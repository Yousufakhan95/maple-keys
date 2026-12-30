package main

import (
	"net/http"
	"net/url"
	"strings"
)

func allowLocalApp(next_fromRouter_server http.Handler) http.Handler {
	return http.HandlerFunc(func(response_toClient_server http.ResponseWriter, request_fromClient_server *http.Request) {
		origin_fromHeader_server := request_fromClient_server.Header.Get("Origin")
		response_toClient_server.Header().Add("Vary", "Origin")
		if origin_fromHeader_server != "" {
			if !allowedOrigin(origin_fromHeader_server, request_fromClient_server) {
				http.Error(response_toClient_server, "origin not allowed", http.StatusForbidden)
				return
			}
			response_toClient_server.Header().Set("Access-Control-Allow-Origin", origin_fromHeader_server)
			if request_fromClient_server.Method == http.MethodOptions {
				response_toClient_server.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, POST, PUT, PATCH, DELETE")
				response_toClient_server.Header().Set("Access-Control-Allow-Headers", "Content-Type, Range, Authorization")
				response_toClient_server.WriteHeader(http.StatusNoContent)
				return
			}
		}
		next_fromRouter_server.ServeHTTP(response_toClient_server, request_fromClient_server)
	})
}

func allowedOrigin(origin_fromHeader_server string, request_fromClient_server *http.Request) bool {
	source_fromURL_server, err_fromParse_server := url.Parse(origin_fromHeader_server)
	if err_fromParse_server != nil || source_fromURL_server.User != nil || (source_fromURL_server.Scheme != "http" && source_fromURL_server.Scheme != "https") || source_fromURL_server.Hostname() == "" || source_fromURL_server.Path != "" || source_fromURL_server.RawQuery != "" || source_fromURL_server.Fragment != "" {
		return false
	}
	if source_fromURL_server.Hostname() == "localhost" || source_fromURL_server.Hostname() == "127.0.0.1" || source_fromURL_server.Hostname() == "::1" {
		return true
	}
	return request_fromClient_server.Method == http.MethodGet && request_fromClient_server.URL.Path == "/api/live" && strings.EqualFold(source_fromURL_server.Host, request_fromClient_server.Host)
}
