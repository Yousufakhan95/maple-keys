package livehttp

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
	"time"
)

const maxListenBody_fromLimit_api = 1 << 20

func NewWebSocketHandler(streamPort_fromConfig_api, workerToken_fromConfig_api, pairingCode_fromConfig_api string) http.Handler {
	target_fromConfig_api := &url.URL{Scheme: "http", Host: net.JoinHostPort("127.0.0.1", streamPort_fromConfig_api), Path: "/live"}
	protocol_fromConfig_api := "patry." + pairingCode_fromConfig_api
	proxy_fromConfig_api := &httputil.ReverseProxy{
		Rewrite: func(proxy_fromRequest_api *httputil.ProxyRequest) {
			proxy_fromRequest_api.SetURL(target_fromConfig_api)
			proxy_fromRequest_api.Out.URL.Path = "/live"
			proxy_fromRequest_api.Out.URL.RawPath = ""
			proxy_fromRequest_api.Out.URL.RawQuery = ""
			proxy_fromRequest_api.Out.Header = http.Header{
				"Authorization":         {"Bearer " + workerToken_fromConfig_api},
				"Connection":            {"Upgrade"},
				"Upgrade":               {"websocket"},
				"Sec-Websocket-Key":     proxy_fromRequest_api.In.Header.Values("Sec-WebSocket-Key"),
				"Sec-Websocket-Version": proxy_fromRequest_api.In.Header.Values("Sec-WebSocket-Version"),
			}
			if origin_fromClient_api := proxy_fromRequest_api.In.Header.Get("Origin"); origin_fromClient_api != "" {
				proxy_fromRequest_api.Out.Header.Set("Origin", origin_fromClient_api)
			}
		},
		ModifyResponse: func(response_fromWorker_api *http.Response) error {
			if response_fromWorker_api.StatusCode == http.StatusSwitchingProtocols {
				accept_fromWorker_api := response_fromWorker_api.Header.Get("Sec-WebSocket-Accept")
				if accept_fromWorker_api == "" {
					return errors.New("invalid websocket handshake")
				}
				response_fromWorker_api.Header = http.Header{
					"Connection":             {"Upgrade"},
					"Upgrade":                {"websocket"},
					"Sec-Websocket-Accept":   {accept_fromWorker_api},
					"Sec-Websocket-Protocol": {protocol_fromConfig_api},
				}
				return nil
			}
			response_fromWorker_api.Header = make(http.Header)
			return nil
		},
	}

	return http.HandlerFunc(func(response_toClient_api http.ResponseWriter, request_fromClient_api *http.Request) {
		if request_fromClient_api.URL.RawQuery != "" || request_fromClient_api.ContentLength != 0 || len(request_fromClient_api.TransferEncoding) != 0 || !validWebSocketUpgrade(request_fromClient_api) {
			http.Error(response_toClient_api, "invalid websocket request", http.StatusBadRequest)
			return
		}
		protocolValues_fromClient_api := request_fromClient_api.Header.Values("Sec-WebSocket-Protocol")
		if len(protocolValues_fromClient_api) != 1 || strings.Contains(protocolValues_fromClient_api[0], ",") || !strings.HasPrefix(protocolValues_fromClient_api[0], "patry.") {
			http.Error(response_toClient_api, "invalid pairing code", http.StatusUnauthorized)
			return
		}
		if !equalCredential(strings.TrimPrefix(protocolValues_fromClient_api[0], "patry."), pairingCode_fromConfig_api) {
			http.Error(response_toClient_api, "invalid pairing code", http.StatusUnauthorized)
			return
		}
		controller_fromResponse_api := http.NewResponseController(response_toClient_api)
		if err_fromDeadline_api := controller_fromResponse_api.SetReadDeadline(time.Time{}); err_fromDeadline_api != nil {
			http.Error(response_toClient_api, "websocket unavailable", http.StatusInternalServerError)
			return
		}
		if err_fromDeadline_api := controller_fromResponse_api.SetWriteDeadline(time.Time{}); err_fromDeadline_api != nil {
			http.Error(response_toClient_api, "websocket unavailable", http.StatusInternalServerError)
			return
		}
		proxy_fromConfig_api.ServeHTTP(response_toClient_api, request_fromClient_api)
	})
}

func NewListenHandler(notesPort_fromConfig_api, pairingCode_fromConfig_api string) http.Handler {
	target_fromConfig_api := &url.URL{Scheme: "http", Host: net.JoinHostPort("127.0.0.1", notesPort_fromConfig_api), Path: "/listen"}
	proxy_fromConfig_api := &httputil.ReverseProxy{
		Rewrite: func(proxy_fromRequest_api *httputil.ProxyRequest) {
			proxy_fromRequest_api.SetURL(target_fromConfig_api)
			proxy_fromRequest_api.Out.URL.Path = "/listen"
			proxy_fromRequest_api.Out.URL.RawPath = ""
			proxy_fromRequest_api.Out.URL.RawQuery = ""
			proxy_fromRequest_api.Out.Header = http.Header{"Content-Type": {"application/json"}}
		},
		ModifyResponse: func(response_fromWorker_api *http.Response) error {
			contentType_fromWorker_api := response_fromWorker_api.Header.Get("Content-Type")
			response_fromWorker_api.Header = make(http.Header)
			if contentType_fromWorker_api != "" {
				response_fromWorker_api.Header.Set("Content-Type", contentType_fromWorker_api)
			}
			return nil
		},
	}

	return http.HandlerFunc(func(response_toClient_api http.ResponseWriter, request_fromClient_api *http.Request) {
		if !authorized(request_fromClient_api, pairingCode_fromConfig_api) {
			http.Error(response_toClient_api, "unauthorized", http.StatusUnauthorized)
			return
		}
		if request_fromClient_api.URL.RawQuery != "" {
			http.Error(response_toClient_api, "invalid request", http.StatusBadRequest)
			return
		}
		mediaType_fromHeader_api, _, err_fromMediaType_api := mime.ParseMediaType(request_fromClient_api.Header.Get("Content-Type"))
		if err_fromMediaType_api != nil || mediaType_fromHeader_api != "application/json" {
			http.Error(response_toClient_api, "application/json required", http.StatusUnsupportedMediaType)
			return
		}
		body_fromClient_api, err_fromBody_api := readListenBody(request_fromClient_api.Context(), response_toClient_api, request_fromClient_api)
		if err_fromBody_api != nil {
			if request_fromClient_api.Context().Err() != nil {
				return
			}
			var tooLarge_fromBody_api *http.MaxBytesError
			if errors.As(err_fromBody_api, &tooLarge_fromBody_api) {
				http.Error(response_toClient_api, "request too large", http.StatusRequestEntityTooLarge)
				return
			}
			http.Error(response_toClient_api, "invalid request body", http.StatusBadRequest)
			return
		}
		if !json.Valid(body_fromClient_api) {
			http.Error(response_toClient_api, "invalid JSON", http.StatusBadRequest)
			return
		}
		request_fromClient_api.Body = io.NopCloser(bytes.NewReader(body_fromClient_api))
		request_fromClient_api.ContentLength = int64(len(body_fromClient_api))
		proxy_fromConfig_api.ServeHTTP(response_toClient_api, request_fromClient_api)
	})
}

func validWebSocketUpgrade(request_fromClient_api *http.Request) bool {
	if request_fromClient_api.ProtoMajor != 1 {
		return false
	}
	upgradeFound_fromConnection_api := false
	for _, connection_fromHeader_api := range request_fromClient_api.Header.Values("Connection") {
		for _, token_fromHeader_api := range strings.Split(connection_fromHeader_api, ",") {
			if strings.EqualFold(strings.TrimSpace(token_fromHeader_api), "upgrade") {
				upgradeFound_fromConnection_api = true
			}
		}
	}
	upgradeValues_fromHeader_api := request_fromClient_api.Header.Values("Upgrade")
	keyValues_fromHeader_api := request_fromClient_api.Header.Values("Sec-WebSocket-Key")
	versionValues_fromHeader_api := request_fromClient_api.Header.Values("Sec-WebSocket-Version")
	if !upgradeFound_fromConnection_api || len(upgradeValues_fromHeader_api) != 1 || !strings.EqualFold(upgradeValues_fromHeader_api[0], "websocket") || len(keyValues_fromHeader_api) != 1 || len(versionValues_fromHeader_api) != 1 || versionValues_fromHeader_api[0] != "13" {
		return false
	}
	keyBytes_fromHeader_api, err_fromKey_api := base64.StdEncoding.DecodeString(keyValues_fromHeader_api[0])
	return err_fromKey_api == nil && len(keyBytes_fromHeader_api) == 16
}

func readListenBody(ctx_fromRequest_api context.Context, response_toClient_api http.ResponseWriter, request_fromClient_api *http.Request) ([]byte, error) {
	if err_fromContext_api := ctx_fromRequest_api.Err(); err_fromContext_api != nil {
		return nil, err_fromContext_api
	}
	if request_fromClient_api.ContentLength > maxListenBody_fromLimit_api {
		return nil, &http.MaxBytesError{Limit: maxListenBody_fromLimit_api}
	}
	return io.ReadAll(http.MaxBytesReader(response_toClient_api, request_fromClient_api.Body, maxListenBody_fromLimit_api))
}

func authorized(request_fromClient_api *http.Request, expected_fromConfig_api string) bool {
	authorizationValues_fromClient_api := request_fromClient_api.Header.Values("Authorization")
	if len(authorizationValues_fromClient_api) != 1 {
		return false
	}
	credential_fromHeader_api, foundBearer_fromHeader_api := strings.CutPrefix(authorizationValues_fromClient_api[0], "Bearer ")
	return foundBearer_fromHeader_api && credential_fromHeader_api != "" && !strings.ContainsAny(credential_fromHeader_api, " \t\r\n,") && equalCredential(credential_fromHeader_api, expected_fromConfig_api)
}

func equalCredential(candidate_fromHeader_api, expected_fromConfig_api string) bool {
	candidateDigest_fromHeader_api := sha256.Sum256([]byte(candidate_fromHeader_api))
	expectedDigest_fromConfig_api := sha256.Sum256([]byte(expected_fromConfig_api))
	return subtle.ConstantTimeCompare(candidateDigest_fromHeader_api[:], expectedDigest_fromConfig_api[:]) == 1
}
