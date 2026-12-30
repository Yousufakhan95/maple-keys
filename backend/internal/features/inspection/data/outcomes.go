package data

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"

	"patry-hackathon/backend/internal/features/inspection/models"
)

func requireFinal(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) error {
	if key_fromRoute_data.Visit_fromRoute_model == "closeout" || key_fromRoute_data.Visit_fromRoute_model == "turnover" {
		key_fromRoute_data.Visit_fromRoute_model = "move-out"
	}
	visit_fromFile_data, err_fromRead_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromRead_data != nil {
		return err_fromRead_data
	}
	if visit_fromFile_data.Status_fromFile_model != "final" {
		return models.Conflict_fromState_model
	}
	return nil
}

func requireTurnover(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) error {
	if err_fromVisit_data := requireFinal(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromVisit_data != nil {
		return err_fromVisit_data
	}
	_, unit_fromDirectory_data, err_fromUnit_data := readUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromUnit_data != nil {
		return err_fromUnit_data
	}
	outgoing_fromUnit_data := unit_fromDirectory_data.Outgoing_fromFile_model
	if unit_fromDirectory_data.Status_fromFile_model != "move_out_final" || outgoing_fromUnit_data == nil || *outgoing_fromUnit_data != key_fromRoute_data.Tenancy_fromRoute_model {
		return models.Conflict_fromState_model
	}
	return nil
}

func requireCloseoutDocuments(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) error {
	key_fromRoute_data.Visit_fromRoute_model = "move-out"
	visit_fromFile_data, err_fromVisit_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromVisit_data != nil {
		return err_fromVisit_data
	}
	key_fromRoute_data.Visit_fromRoute_model = "closeout"
	for _, document_fromList_data := range []string{"comparison", "review", "notes"} {
		document_fromFile_data, err_fromRead_data := readJSON[models.Document](ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/"+document_fromList_data+".json")
		if errors.Is(err_fromRead_data, models.Missing_fromLookup_model) {
			return models.Conflict_fromState_model
		}
		if err_fromRead_data != nil {
			return err_fromRead_data
		}
		if !completeDocument(document_fromList_data, document_fromFile_data, visit_fromFile_data) {
			return models.Conflict_fromState_model
		}
	}
	return nil
}

func completeDocument(name_fromList_data string, document_fromFile_data models.Document, visit_fromFile_data models.Inspection) bool {
	switch name_fromList_data {
	case "comparison":
		var items_fromDocument_data []models.ComparisonItem
		if json.Unmarshal(document_fromFile_data["items"], &items_fromDocument_data) != nil || items_fromDocument_data == nil {
			return false
		}
		compared_fromItems_data := make(map[int]bool, len(items_fromDocument_data))
		for _, item_fromList_data := range items_fromDocument_data {
			if item_fromList_data.Item_fromDocument_model < 1 || compared_fromItems_data[item_fromList_data.Item_fromDocument_model] {
				return false
			}
			compared_fromItems_data[item_fromList_data.Item_fromDocument_model] = true
		}
		for _, item_fromVisit_data := range visit_fromFile_data.Items_fromFile_model {
			if !compared_fromItems_data[item_fromVisit_data.ID_fromFile_model] {
				return false
			}
		}
		return true
	case "review":
		var decisions_fromDocument_data []models.ReviewDecision
		if json.Unmarshal(document_fromFile_data["decisions"], &decisions_fromDocument_data) != nil || decisions_fromDocument_data == nil {
			return false
		}
		reviewed_fromItems_data := make(map[int]bool, len(decisions_fromDocument_data))
		for _, decision_fromList_data := range decisions_fromDocument_data {
			id_fromDecision_data := decision_fromList_data.Item_fromDocument_model
			if id_fromDecision_data < 1 || reviewed_fromItems_data[id_fromDecision_data] {
				return false
			}
			reviewed_fromItems_data[id_fromDecision_data] = true
			if decision_fromList_data.Decision_fromDocument_model != "" {
				continue
			}
			switch decision_fromList_data.Label_fromDocument_model {
			case "Normal wear", "Damage", "Maintenance":
				if !decision_fromList_data.Confirmed_fromDocument_model || decision_fromList_data.Rating_fromDocument_model < 1 || decision_fromList_data.Original_fromDocument_model > 5 || decision_fromList_data.Rating_fromDocument_model >= decision_fromList_data.Original_fromDocument_model {
					return false
				}
			default:
				return false
			}
		}
		return true
	case "notes":
		var notes_fromDocument_data []*string
		if json.Unmarshal(document_fromFile_data["notes"], &notes_fromDocument_data) != nil || notes_fromDocument_data == nil {
			return false
		}
		for _, note_fromList_data := range notes_fromDocument_data {
			if note_fromList_data == nil {
				return false
			}
		}
		return true
	}
	return false
}

func GetDocument(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.Document, error) {
	if err_fromVisit_data := requireFinal(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromVisit_data != nil {
		return nil, err_fromVisit_data
	}
	return readJSON[models.Document](ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/"+key_fromRoute_data.Document_fromRoute_model+".json")
}

func PutDocument(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.Document) (models.Document, error) {
	if len(input_fromRequest_data) == 0 {
		return nil, models.Invalid_fromInput_model
	}
	if err_fromState_data := requireTurnover(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromState_data != nil {
		return nil, err_fromState_data
	}
	if key_fromRoute_data.Visit_fromRoute_model == "closeout" {
		if err_fromReport_data := requireAbsent(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/report.pdf"); err_fromReport_data != nil {
			return nil, err_fromReport_data
		}
	}
	path_forDocument_data := visitPath(key_fromRoute_data) + "/" + key_fromRoute_data.Document_fromRoute_model + ".json"
	return input_fromRequest_data, writeJSON(ctx_fromRequest_data, tx_fromStore_data, path_forDocument_data, input_fromRequest_data)
}

func requireAbsent(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string) error {
	if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
		return err_fromContext_data
	}
	_, err_fromStat_data := tx_fromStore_data.root_fromStore_data.Lstat(path_fromKey_data)
	if errors.Is(err_fromStat_data, fs.ErrNotExist) {
		return nil
	}
	if err_fromStat_data != nil {
		return err_fromStat_data
	}
	return models.Conflict_fromState_model
}

func PutReport(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.File) (models.Media, error) {
	if input_fromRequest_data.Metadata_fromMultipart_model != nil {
		return models.Media{}, models.Invalid_fromInput_model
	}
	if err_fromVisit_data := requireFinal(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromVisit_data != nil {
		return models.Media{}, err_fromVisit_data
	}
	if key_fromRoute_data.Visit_fromRoute_model == "closeout" {
		if err_fromDocuments_data := requireCloseoutDocuments(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromDocuments_data != nil {
			return models.Media{}, err_fromDocuments_data
		}
	}
	path_forReport_data := visitPath(key_fromRoute_data) + "/report.pdf"
	if err_fromReport_data := requireAbsent(ctx_fromRequest_data, tx_fromStore_data, path_forReport_data); err_fromReport_data != nil {
		return models.Media{}, err_fromReport_data
	}
	return models.Media{ID_fromFile_model: "report", URL_forClient_model: "/api/" + path_forReport_data, Type_fromFile_model: "application/pdf"}, writeFile(ctx_fromRequest_data, tx_fromStore_data, path_forReport_data, input_fromRequest_data.Bytes_fromBody_model)
}

func GetReport(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.File, error) {
	if err_fromVisit_data := requireFinal(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data); err_fromVisit_data != nil {
		return models.File{}, err_fromVisit_data
	}
	bytes_fromFile_data, err_fromRead_data := readFile(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/report.pdf")
	return models.File{Type_fromHeader_model: "application/pdf", Bytes_fromBody_model: bytes_fromFile_data}, err_fromRead_data
}
