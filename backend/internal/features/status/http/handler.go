package statushttp

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"

	"patry-hackathon/backend/internal/features/status/models"
)

func NewHandler(readStatus_fromInjection_api func(context.Context) (models.Status, error)) http.HandlerFunc {
	return func(response_toClient_api http.ResponseWriter, request_fromClient_api *http.Request) {
		ctx_fromRequest_api := request_fromClient_api.Context()
		status_fromData_api, readErr_fromData_api := readStatus_fromInjection_api(ctx_fromRequest_api)
		if readErr_fromData_api != nil {
			if ctx_fromRequest_api.Err() == nil {
				slog.ErrorContext(ctx_fromRequest_api, "read status", "error", readErr_fromData_api)
				http.Error(response_toClient_api, "storage unavailable", http.StatusServiceUnavailable)
			}
			return
		}

		response_toClient_api.Header().Set("Content-Type", "application/json")
		if writeErr_fromEncoder_api := json.NewEncoder(response_toClient_api).Encode(status_fromData_api); writeErr_fromEncoder_api != nil {
			slog.ErrorContext(ctx_fromRequest_api, "write status", "error", writeErr_fromEncoder_api)
		}
	}
}
