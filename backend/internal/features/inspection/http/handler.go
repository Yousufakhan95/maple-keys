package inspectionhttp

import (
	"bytes"
	"context"
	"encoding/json"
	jsonv2 "encoding/json/v2"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"path"
	"strconv"
	"strings"

	"patry-hackathon/backend/internal/features/inspection/models"
)

type operation[I, O any] func(context.Context, models.Key, I) (O, error)
type decoder[I any] func(context.Context, *http.Request) (I, error)

const (
	tooLarge_fromBody_api    models.Problem = "body too large"
	unsupported_fromBody_api models.Problem = "unsupported media type"
)

func Read[O any](operation_fromInjection_api operation[models.Empty, O]) http.Handler {
	return handler(operation_fromInjection_api, emptyBody, writeJSON[O])
}

func Save[I, O any](operation_fromInjection_api operation[I, O]) http.Handler {
	return handler(operation_fromInjection_api, readJSON[I], writeJSON[O])
}

func Download(operation_fromInjection_api operation[models.Empty, models.File]) http.Handler {
	return handler(operation_fromInjection_api, emptyBody, writeFile)
}

func handler[I, O any](operation_fromInjection_api operation[I, O], decode_fromInjection_api decoder[I], write_fromInjection_api func(context.Context, http.ResponseWriter, *http.Request, O) error) http.Handler {
	return http.HandlerFunc(func(response_toClient_api http.ResponseWriter, request_fromClient_api *http.Request) {
		ctx_fromRequest_api := request_fromClient_api.Context()
		key_fromRoute_api, err_fromRoute_api := parseKey(request_fromClient_api)
		if err_fromRoute_api != nil {
			writeError(ctx_fromRequest_api, response_toClient_api, err_fromRoute_api)
			return
		}
		input_fromClient_api, err_fromInput_api := decode_fromInjection_api(ctx_fromRequest_api, request_fromClient_api)
		if err_fromInput_api != nil {
			writeError(ctx_fromRequest_api, response_toClient_api, err_fromInput_api)
			return
		}
		output_fromData_api, err_fromData_api := operation_fromInjection_api(ctx_fromRequest_api, key_fromRoute_api, input_fromClient_api)
		if err_fromData_api != nil {
			writeError(ctx_fromRequest_api, response_toClient_api, err_fromData_api)
			return
		}
		if err_fromWrite_api := write_fromInjection_api(ctx_fromRequest_api, response_toClient_api, request_fromClient_api, output_fromData_api); err_fromWrite_api != nil {
			slog.ErrorContext(ctx_fromRequest_api, "write response", "error", err_fromWrite_api)
		}
	})
}

func parseKey(request_fromClient_api *http.Request) (models.Key, error) {
	value_fromRoute_api := request_fromClient_api.PathValue
	key_fromRoute_api := models.Key{
		Property_fromRoute_model:    value_fromRoute_api("property"),
		Unit_fromRoute_model:        value_fromRoute_api("unit"),
		Tenancy_fromRoute_model:     value_fromRoute_api("tenancy"),
		Visit_fromRoute_model:       value_fromRoute_api("visit"),
		Note_fromRoute_model:        value_fromRoute_api("note"),
		Photo_fromRoute_model:       value_fromRoute_api("photo"),
		Recording_fromRoute_model:   value_fromRoute_api("recording"),
		Observation_fromRoute_model: value_fromRoute_api("observation"),
	}
	if after_fromRoute_api := value_fromRoute_api("after"); after_fromRoute_api != "" {
		tenancy_fromRoute_api, ok_fromPrefix_api := strings.CutPrefix(after_fromRoute_api, "after-")
		if !ok_fromPrefix_api || !models.ValidID(tenancy_fromRoute_api) {
			return models.Key{}, models.Invalid_fromInput_model
		}
		key_fromRoute_api.Tenancy_fromRoute_model = tenancy_fromRoute_api
		key_fromRoute_api.Visit_fromRoute_model = "turnover"
		if path.Base(request_fromClient_api.Pattern) == "work-notes" {
			key_fromRoute_api.Document_fromRoute_model = "work-notes"
		}
	} else if strings.Contains(request_fromClient_api.Pattern, "/closeout/") {
		key_fromRoute_api.Visit_fromRoute_model = "closeout"
		key_fromRoute_api.Document_fromRoute_model = path.Base(request_fromClient_api.Pattern)
	} else if visit_fromRoute_api := key_fromRoute_api.Visit_fromRoute_model; visit_fromRoute_api != "" && visit_fromRoute_api != "move-in" && visit_fromRoute_api != "move-out" {
		if visit_fromRoute_api != "closeout" || path.Base(request_fromClient_api.Pattern) != "report.pdf" {
			return models.Key{}, models.Invalid_fromInput_model
		}
	}
	for _, id_fromRoute_api := range []string{key_fromRoute_api.Property_fromRoute_model, key_fromRoute_api.Unit_fromRoute_model, key_fromRoute_api.Tenancy_fromRoute_model, key_fromRoute_api.Note_fromRoute_model, key_fromRoute_api.Photo_fromRoute_model, key_fromRoute_api.Recording_fromRoute_model, key_fromRoute_api.Observation_fromRoute_model} {
		if id_fromRoute_api != "" && !models.ValidID(id_fromRoute_api) {
			return models.Key{}, models.Invalid_fromInput_model
		}
	}
	if raw_fromItem_api := value_fromRoute_api("item"); raw_fromItem_api != "" {
		id_fromItem_api, err_fromItem_api := strconv.Atoi(raw_fromItem_api)
		if err_fromItem_api != nil || id_fromItem_api <= 0 {
			return models.Key{}, models.Invalid_fromInput_model
		}
		key_fromRoute_api.Item_fromRoute_model = id_fromItem_api
	}
	return key_fromRoute_api, nil
}

func emptyBody(_ context.Context, _ *http.Request) (models.Empty, error) { return models.Empty{}, nil }

func readBody(ctx_fromRequest_api context.Context, request_fromClient_api *http.Request, limit_fromRoute_api int64) ([]byte, error) {
	if err_fromContext_api := ctx_fromRequest_api.Err(); err_fromContext_api != nil {
		return nil, err_fromContext_api
	}
	if request_fromClient_api.ContentLength > limit_fromRoute_api {
		return nil, tooLarge_fromBody_api
	}
	bytes_fromBody_api, err_fromRead_api := io.ReadAll(io.LimitReader(request_fromClient_api.Body, limit_fromRoute_api+1))
	if err_fromRead_api != nil {
		return nil, models.Invalid_fromInput_model
	}
	if int64(len(bytes_fromBody_api)) > limit_fromRoute_api {
		return nil, tooLarge_fromBody_api
	}
	return bytes_fromBody_api, nil
}

func readJSON[I any](ctx_fromRequest_api context.Context, request_fromClient_api *http.Request) (I, error) {
	var input_fromBody_api I
	format_fromHeader_api, _, err_fromHeader_api := mime.ParseMediaType(request_fromClient_api.Header.Get("Content-Type"))
	if err_fromHeader_api != nil || format_fromHeader_api != "application/json" {
		return input_fromBody_api, unsupported_fromBody_api
	}
	bytes_fromBody_api, err_fromBody_api := readBody(ctx_fromRequest_api, request_fromClient_api, 1<<20)
	if err_fromBody_api != nil {
		return input_fromBody_api, err_fromBody_api
	}
	bytes_fromBody_api = bytes.TrimSpace(bytes_fromBody_api)
	if len(bytes_fromBody_api) == 0 || bytes_fromBody_api[0] != '{' || jsonv2.Unmarshal(bytes_fromBody_api, &input_fromBody_api, jsonv2.RejectUnknownMembers(true)) != nil {
		return input_fromBody_api, models.Invalid_fromInput_model
	}
	return input_fromBody_api, nil
}

func writeJSON[O any](_ context.Context, response_toClient_api http.ResponseWriter, request_fromClient_api *http.Request, output_fromData_api O) error {
	if request_fromClient_api.Method == http.MethodDelete {
		response_toClient_api.WriteHeader(http.StatusNoContent)
		return nil
	}
	response_toClient_api.Header().Set("Content-Type", "application/json")
	if request_fromClient_api.Method == http.MethodPost || path.Base(request_fromClient_api.Pattern) == "report.pdf" {
		response_toClient_api.WriteHeader(http.StatusCreated)
	}
	return json.NewEncoder(response_toClient_api).Encode(output_fromData_api)
}

func writeError(ctx_fromRequest_api context.Context, response_toClient_api http.ResponseWriter, err_fromOperation_api error) {
	problem_fromError_api, ok_fromError_api := errors.AsType[models.Problem](err_fromOperation_api)
	if !ok_fromError_api {
		if ctx_fromRequest_api.Err() == nil {
			slog.ErrorContext(ctx_fromRequest_api, "inspection storage", "error", err_fromOperation_api)
			http.Error(response_toClient_api, "storage unavailable", http.StatusServiceUnavailable)
		}
		return
	}
	status_fromError_api := http.StatusBadRequest
	switch problem_fromError_api {
	case models.Missing_fromLookup_model:
		status_fromError_api = http.StatusNotFound
	case models.Conflict_fromState_model:
		status_fromError_api = http.StatusConflict
	case tooLarge_fromBody_api:
		status_fromError_api = http.StatusRequestEntityTooLarge
	case unsupported_fromBody_api:
		status_fromError_api = http.StatusUnsupportedMediaType
	}
	http.Error(response_toClient_api, problem_fromError_api.Error(), status_fromError_api)
}
