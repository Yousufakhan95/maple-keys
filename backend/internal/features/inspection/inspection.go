package inspection

import (
	"net/http"

	"patry-hackathon/backend/internal/features/inspection/data"
	inspectionhttp "patry-hackathon/backend/internal/features/inspection/http"
)

func RegisterRoutes(router_fromInjection_feature *http.ServeMux, directory_fromConfig_feature string) {
	store_fromDirectory_feature := data.NewStore(directory_fromConfig_feature)
	const (
		unit_fromRoute_feature     = "/api/properties/{property}/units/{unit}"
		tenancy_fromRoute_feature  = unit_fromRoute_feature + "/tenancies/{tenancy}"
		visit_fromRoute_feature    = tenancy_fromRoute_feature + "/{visit}"
		turnover_fromRoute_feature = unit_fromRoute_feature + "/turnovers/{after}"
	)
	handle_onRouter_feature := router_fromInjection_feature.Handle
	handle_onRouter_feature("GET /api/properties", inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.ListProperties)))
	handle_onRouter_feature("GET "+unit_fromRoute_feature, inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.GetUnit)))
	handle_onRouter_feature("PATCH "+unit_fromRoute_feature, inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.SetOccupancy)))
	handle_onRouter_feature("PUT "+unit_fromRoute_feature+"/visits/{visit}", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.StartVisit)))
	handle_onRouter_feature("GET "+visit_fromRoute_feature, inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.GetInspection)))
	handle_onRouter_feature("PUT "+visit_fromRoute_feature+"/final", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.FinalizeVisit)))
	handle_onRouter_feature("DELETE "+visit_fromRoute_feature, inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.DeleteVisit)))
	handle_onRouter_feature("PATCH "+visit_fromRoute_feature+"/items/{item}", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.SetRating)))
	handle_onRouter_feature("POST "+visit_fromRoute_feature+"/notes", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.AddNote)))
	handle_onRouter_feature("PATCH "+visit_fromRoute_feature+"/notes/{note}", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.EditNote)))
	handle_onRouter_feature("DELETE "+visit_fromRoute_feature+"/notes/{note}", inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.DeleteNote)))

	for _, base_fromRoutes_feature := range []string{visit_fromRoute_feature + "/items/{item}", turnover_fromRoute_feature} {
		photos_fromBase_feature := base_fromRoutes_feature + "/photos"
		handle_onRouter_feature("POST "+photos_fromBase_feature, inspectionhttp.Upload(data.Bind(store_fromDirectory_feature, data.AddPhoto), inspectionhttp.Photo_fromRoute_api))
		handle_onRouter_feature("GET "+photos_fromBase_feature, inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.ListPhotos)))
		handle_onRouter_feature("GET "+photos_fromBase_feature+"/{photo}", inspectionhttp.Download(data.Bind(store_fromDirectory_feature, data.GetPhoto)))
		handle_onRouter_feature("DELETE "+photos_fromBase_feature+"/{photo}", inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.DeletePhoto)))
	}
	const recordings_fromVisit_feature = visit_fromRoute_feature + "/recordings"
	handle_onRouter_feature("POST "+recordings_fromVisit_feature, inspectionhttp.Upload(data.Bind(store_fromDirectory_feature, data.AddRecording), inspectionhttp.Recording_fromRoute_api))
	handle_onRouter_feature("GET "+recordings_fromVisit_feature+"/{recording}", inspectionhttp.Download(data.Bind(store_fromDirectory_feature, data.GetRecording)))
	handle_onRouter_feature("DELETE "+recordings_fromVisit_feature+"/{recording}", inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.DeleteRecording)))
	handle_onRouter_feature("POST "+recordings_fromVisit_feature+"/{recording}/transcript", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.AppendTranscript)))
	handle_onRouter_feature("POST "+recordings_fromVisit_feature+"/{recording}/observations", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.AppendObservation)))
	handle_onRouter_feature("PUT "+recordings_fromVisit_feature+"/{recording}/observations/{observation}/review", inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.ReviewObservation)))

	for _, route_fromDocuments_feature := range []string{tenancy_fromRoute_feature + "/closeout/comparison", tenancy_fromRoute_feature + "/closeout/review", tenancy_fromRoute_feature + "/closeout/notes", turnover_fromRoute_feature + "/work-notes"} {
		handle_onRouter_feature("GET "+route_fromDocuments_feature, inspectionhttp.Read(data.Bind(store_fromDirectory_feature, data.GetDocument)))
		handle_onRouter_feature("PUT "+route_fromDocuments_feature, inspectionhttp.Save(data.Bind(store_fromDirectory_feature, data.PutDocument)))
	}
	handle_onRouter_feature("PUT "+visit_fromRoute_feature+"/report.pdf", inspectionhttp.Upload(data.Bind(store_fromDirectory_feature, data.PutReport), inspectionhttp.Report_fromRoute_api))
	handle_onRouter_feature("GET "+visit_fromRoute_feature+"/report.pdf", inspectionhttp.Download(data.Bind(store_fromDirectory_feature, data.GetReport)))
}
