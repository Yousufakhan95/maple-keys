package status

import (
	"net/http"

	"patry-hackathon/backend/internal/features/status/data"
	statushttp "patry-hackathon/backend/internal/features/status/http"
)

func RegisterRoutes(router_fromInjection_feature *http.ServeMux, directory_fromConfig_feature string) {
	router_fromInjection_feature.Handle("GET /api/status", statushttp.NewHandler(data.Directory(directory_fromConfig_feature).ReadStatus))
}
