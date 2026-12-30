package data

import (
	"cmp"
	"context"
	"slices"
	"time"

	"patry-hackathon/backend/internal/features/inspection/models"
)

func ListProperties(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, _ models.Key, _ models.Empty) (models.Directory, error) {
	return readJSON[models.Directory](ctx_fromRequest_data, tx_fromStore_data, "properties.json")
}

func readUnit(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (models.Directory, models.Unit, error) {
	directory_fromFile_data, err_fromFile_data := ListProperties(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, models.Empty{})
	if err_fromFile_data != nil {
		return models.Directory{}, models.Unit{}, err_fromFile_data
	}
	unit_fromDirectory_data, found_inDirectory_data := directory_fromFile_data.Properties_fromFile_model[key_fromRoute_data.Property_fromRoute_model].Units_fromFile_model[key_fromRoute_data.Unit_fromRoute_model]
	if !found_inDirectory_data {
		return models.Directory{}, models.Unit{}, models.Missing_fromLookup_model
	}
	return directory_fromFile_data, unit_fromDirectory_data, nil
}

func saveUnit(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, directory_fromFile_data models.Directory, unit_toSave_data models.Unit) error {
	units_fromProperty_data := directory_fromFile_data.Properties_fromFile_model[key_fromRoute_data.Property_fromRoute_model].Units_fromFile_model
	if units_fromProperty_data == nil {
		return models.Missing_fromLookup_model
	}
	units_fromProperty_data[key_fromRoute_data.Unit_fromRoute_model] = unit_toSave_data
	return writeJSON(ctx_fromRequest_data, tx_fromStore_data, "properties.json", directory_fromFile_data)
}

func readTenancy(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (models.Tenancy, error) {
	tenancy_fromFile_data, err_fromFile_data := readJSON[models.Tenancy](ctx_fromRequest_data, tx_fromStore_data, tenancyPath(key_fromRoute_data)+"/tenancy.json")
	if err_fromFile_data != nil {
		return models.Tenancy{}, err_fromFile_data
	}
	if tenancy_fromFile_data.ID_fromFile_model != key_fromRoute_data.Tenancy_fromRoute_model ||
		tenancy_fromFile_data.Property_fromFile_model != key_fromRoute_data.Property_fromRoute_model ||
		tenancy_fromFile_data.Unit_fromFile_model != key_fromRoute_data.Unit_fromRoute_model {
		return models.Tenancy{}, models.Conflict_fromState_model
	}
	return tenancy_fromFile_data, nil
}

func GetUnit(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.History, error) {
	_, unit_fromDirectory_data, err_fromUnit_data := readUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromUnit_data != nil {
		return models.History{}, err_fromUnit_data
	}
	ids_fromFiles_data, err_fromList_data := listFiles(ctx_fromRequest_data, tx_fromStore_data, unitPath(key_fromRoute_data)+"/tenancies")
	if err_fromList_data != nil {
		return models.History{}, err_fromList_data
	}
	tenancies_fromFiles_data := make([]models.Tenancy, 0, len(ids_fromFiles_data))
	for _, id_fromFiles_data := range ids_fromFiles_data {
		if !models.ValidID(id_fromFiles_data) {
			continue
		}
		key_fromRoute_data.Tenancy_fromRoute_model = id_fromFiles_data
		tenancy_fromFile_data, err_fromFile_data := readTenancy(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
		if err_fromFile_data != nil {
			return models.History{}, err_fromFile_data
		}
		tenancies_fromFiles_data = append(tenancies_fromFiles_data, tenancy_fromFile_data)
	}
	slices.SortStableFunc(tenancies_fromFiles_data, func(left_fromHistory_data, right_fromHistory_data models.Tenancy) int {
		return cmp.Compare(left_fromHistory_data.MoveIn_fromFile_model, right_fromHistory_data.MoveIn_fromFile_model)
	})
	return models.History{Unit_fromDirectory_model: unit_fromDirectory_data, Tenancies_fromFiles_model: tenancies_fromFiles_data}, nil
}

func SetOccupancy(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.Occupancy) (models.Unit, error) {
	if input_fromRequest_data.Occupancy_fromBody_model != "vacant" && input_fromRequest_data.Occupancy_fromBody_model != "occupied" {
		return models.Unit{}, models.Invalid_fromInput_model
	}
	directory_fromFile_data, unit_fromDirectory_data, err_fromUnit_data := readUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromUnit_data != nil {
		return models.Unit{}, err_fromUnit_data
	}
	unit_fromDirectory_data.Occupancy_fromFile_model = input_fromRequest_data.Occupancy_fromBody_model
	return unit_fromDirectory_data, saveUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, directory_fromFile_data, unit_fromDirectory_data)
}

func currentVisit(unit_fromDirectory_data models.Unit, key_fromRoute_data models.Key) (models.Key, error) {
	id_fromUnit_data := unit_fromDirectory_data.Outgoing_fromFile_model
	switch unit_fromDirectory_data.Status_fromFile_model {
	case "move_out_pending", "move_in_final":
		key_fromRoute_data.Visit_fromRoute_model = "move-in"
	case "move_in_draft":
		key_fromRoute_data.Visit_fromRoute_model = "move-in"
		id_fromUnit_data = unit_fromDirectory_data.Incoming_fromFile_model
	case "move_out_draft", "move_out_final":
		key_fromRoute_data.Visit_fromRoute_model = "move-out"
	default:
		return models.Key{}, models.Conflict_fromState_model
	}
	if id_fromUnit_data == nil || !models.ValidID(*id_fromUnit_data) {
		return models.Key{}, models.Conflict_fromState_model
	}
	key_fromRoute_data.Tenancy_fromRoute_model = *id_fromUnit_data
	return key_fromRoute_data, nil
}

func newDraft(key_forVisit_data models.Key, date_forVisit_data string, checklist_fromPrevious_data []models.Item) models.Inspection {
	items_forVisit_data := make([]models.Item, len(checklist_fromPrevious_data))
	for index_fromList_data, item_fromChecklist_data := range checklist_fromPrevious_data {
		items_forVisit_data[index_fromList_data] = models.Item{
			ID_fromFile_model:     item_fromChecklist_data.ID_fromFile_model,
			Room_fromFile_model:   item_fromChecklist_data.Room_fromFile_model,
			Name_fromFile_model:   item_fromChecklist_data.Name_fromFile_model,
			Notes_fromFile_model:  []string{},
			Photos_fromFile_model: []string{},
		}
	}
	return models.Inspection{
		ID_fromFile_model:      newID(),
		Tenancy_fromFile_model: key_forVisit_data.Tenancy_fromRoute_model,
		Type_fromFile_model:    key_forVisit_data.Visit_fromRoute_model,
		Date_fromFile_model:    date_forVisit_data,
		Status_fromFile_model:  "draft",
		Items_fromFile_model:   items_forVisit_data,
	}
}

func StartVisit(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromRequest_data models.Start) (models.Inspection, error) {
	date_forVisit_data := input_fromRequest_data.Date_fromBody_model
	if date_forVisit_data != "" {
		if date_fromInput_data, err_fromParse_data := time.Parse(time.DateOnly, date_forVisit_data); err_fromParse_data != nil || date_fromInput_data.Year() == 0 {
			return models.Inspection{}, models.Invalid_fromInput_model
		}
	}
	directory_fromFile_data, unit_fromDirectory_data, err_fromUnit_data := readUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromUnit_data != nil {
		return models.Inspection{}, err_fromUnit_data
	}
	key_fromUnit_data, err_fromVisit_data := currentVisit(unit_fromDirectory_data, key_fromRoute_data)
	if err_fromVisit_data != nil {
		return models.Inspection{}, err_fromVisit_data
	}
	previous_fromFile_data, err_fromInspection_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromUnit_data)
	if err_fromInspection_data != nil {
		return models.Inspection{}, err_fromInspection_data
	}
	if key_fromRoute_data.Visit_fromRoute_model == key_fromUnit_data.Visit_fromRoute_model {
		if unit_fromDirectory_data.Status_fromFile_model == "move_out_pending" || date_forVisit_data != "" && date_forVisit_data != previous_fromFile_data.Date_fromFile_model {
			return models.Inspection{}, models.Conflict_fromState_model
		}
		return previous_fromFile_data, nil
	}
	if previous_fromFile_data.Status_fromFile_model != "final" {
		return models.Inspection{}, models.Conflict_fromState_model
	}
	if key_fromRoute_data.Visit_fromRoute_model == "move-in" && unit_fromDirectory_data.Status_fromFile_model == "move_out_final" {
		if err_fromDocuments_data := requireCloseoutDocuments(ctx_fromRequest_data, tx_fromStore_data, key_fromUnit_data); err_fromDocuments_data != nil {
			return models.Inspection{}, err_fromDocuments_data
		}
	}
	tenancy_fromFile_data, err_fromTenancy_data := readTenancy(ctx_fromRequest_data, tx_fromStore_data, key_fromUnit_data)
	if err_fromTenancy_data != nil {
		return models.Inspection{}, err_fromTenancy_data
	}
	if key_fromRoute_data.Visit_fromRoute_model == "move-out" && tenancy_fromFile_data.MoveOut_fromFile_model != nil {
		if date_forVisit_data != "" && date_forVisit_data != *tenancy_fromFile_data.MoveOut_fromFile_model {
			return models.Inspection{}, models.Conflict_fromState_model
		}
		date_forVisit_data = *tenancy_fromFile_data.MoveOut_fromFile_model
	}
	if date_forVisit_data == "" || date_forVisit_data < previous_fromFile_data.Date_fromFile_model {
		return models.Inspection{}, models.Invalid_fromInput_model
	}

	if key_fromRoute_data.Visit_fromRoute_model == "move-in" {
		key_fromRoute_data.Tenancy_fromRoute_model = newID()
		incoming_forVisit_data := models.Tenancy{
			ID_fromFile_model:       key_fromRoute_data.Tenancy_fromRoute_model,
			Property_fromFile_model: key_fromRoute_data.Property_fromRoute_model,
			Unit_fromFile_model:     key_fromRoute_data.Unit_fromRoute_model,
			MoveIn_fromFile_model:   date_forVisit_data,
		}
		if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, tenancyPath(key_fromRoute_data)+"/tenancy.json", incoming_forVisit_data); err_fromWrite_data != nil {
			return models.Inspection{}, err_fromWrite_data
		}
		unit_fromDirectory_data.Incoming_fromFile_model = &incoming_forVisit_data.ID_fromFile_model
		unit_fromDirectory_data.Status_fromFile_model = "move_in_draft"
	} else {
		key_fromRoute_data.Tenancy_fromRoute_model = tenancy_fromFile_data.ID_fromFile_model
		unit_fromDirectory_data.Status_fromFile_model = "move_out_draft"
	}
	existing_fromVisit_data, err_fromList_data := listFiles(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data))
	if err_fromList_data != nil {
		return models.Inspection{}, err_fromList_data
	}
	if len(existing_fromVisit_data) > 0 {
		return models.Inspection{}, models.Conflict_fromState_model
	}
	inspection_forVisit_data := newDraft(key_fromRoute_data, date_forVisit_data, previous_fromFile_data.Items_fromFile_model)
	if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/inspection.json", inspection_forVisit_data); err_fromWrite_data != nil {
		return models.Inspection{}, err_fromWrite_data
	}
	return inspection_forVisit_data, saveUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, directory_fromFile_data, unit_fromDirectory_data)
}

func matchesDraft(unit_fromDirectory_data models.Unit, key_fromRoute_data models.Key, inspection_fromFile_data models.Inspection) bool {
	if inspection_fromFile_data.Status_fromFile_model != "draft" {
		return false
	}
	if unit_fromDirectory_data.Status_fromFile_model != "move_in_draft" && unit_fromDirectory_data.Status_fromFile_model != "move_out_draft" {
		return false
	}
	key_fromUnit_data, err_fromVisit_data := currentVisit(unit_fromDirectory_data, key_fromRoute_data)
	return err_fromVisit_data == nil && key_fromUnit_data == key_fromRoute_data
}

func hasPendingItem(inspection_fromFile_data models.Inspection) bool {
	for _, item_fromList_data := range inspection_fromFile_data.Items_fromFile_model {
		if item_fromList_data.Rating_fromFile_model == nil && item_fromList_data.Unchecked_fromFile_model == nil {
			return true
		}
	}
	return false
}

func FinalizeVisit(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, input_fromBody_data models.Confirmation) (models.Inspection, error) {
	if input_fromBody_data.Revision_fromBody_model == "" || (key_fromRoute_data.Visit_fromRoute_model == "move-out") != (input_fromBody_data.Baseline_fromBody_model != "") {
		return models.Inspection{}, models.Invalid_fromInput_model
	}
	view_fromFiles_data, err_fromView_data := GetInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, models.Empty{})
	if err_fromView_data != nil {
		return models.Inspection{}, err_fromView_data
	}
	if view_fromFiles_data.Revision_fromView_model != input_fromBody_data.Revision_fromBody_model {
		return models.Inspection{}, models.Conflict_fromState_model
	}
	if key_fromRoute_data.Visit_fromRoute_model == "move-out" {
		baseline_fromRoute_data := key_fromRoute_data
		baseline_fromRoute_data.Visit_fromRoute_model = "move-in"
		original_fromFiles_data, err_fromOriginal_data := GetInspection(ctx_fromRequest_data, tx_fromStore_data, baseline_fromRoute_data, models.Empty{})
		if err_fromOriginal_data != nil {
			return models.Inspection{}, err_fromOriginal_data
		}
		if original_fromFiles_data.Revision_fromView_model != input_fromBody_data.Baseline_fromBody_model {
			return models.Inspection{}, models.Conflict_fromState_model
		}
	}
	inspection_fromFile_data := view_fromFiles_data.Inspection_fromFile_model
	if inspection_fromFile_data.Status_fromFile_model == "final" {
		return inspection_fromFile_data, nil
	}
	directory_fromFile_data, unit_fromDirectory_data, err_fromUnit_data := readUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromUnit_data != nil {
		return models.Inspection{}, err_fromUnit_data
	}
	if !matchesDraft(unit_fromDirectory_data, key_fromRoute_data, inspection_fromFile_data) {
		return models.Inspection{}, models.Conflict_fromState_model
	}
	if hasPendingItem(inspection_fromFile_data) {
		return models.Inspection{}, models.Conflict_fromState_model
	}
	tenancy_fromFile_data, err_fromTenancy_data := readTenancy(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromTenancy_data != nil {
		return models.Inspection{}, err_fromTenancy_data
	}
	if key_fromRoute_data.Visit_fromRoute_model == "move-in" {
		unit_fromDirectory_data.Status_fromFile_model = "move_in_final"
		unit_fromDirectory_data.Outgoing_fromFile_model = unit_fromDirectory_data.Incoming_fromFile_model
		unit_fromDirectory_data.Incoming_fromFile_model = nil
	} else {
		unit_fromDirectory_data.Status_fromFile_model = "move_out_final"
		if tenancy_fromFile_data.MoveOut_fromFile_model == nil {
			tenancy_fromFile_data.MoveOut_fromFile_model = &inspection_fromFile_data.Date_fromFile_model
			if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, tenancyPath(key_fromRoute_data)+"/tenancy.json", tenancy_fromFile_data); err_fromWrite_data != nil {
				return models.Inspection{}, err_fromWrite_data
			}
		}
	}
	inspection_fromFile_data.Status_fromFile_model = "final"
	if err_fromWrite_data := writeJSON(ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/inspection.json", inspection_fromFile_data); err_fromWrite_data != nil {
		return models.Inspection{}, err_fromWrite_data
	}
	return inspection_fromFile_data, saveUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, directory_fromFile_data, unit_fromDirectory_data)
}

func DeleteVisit(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key, _ models.Empty) (models.Empty, error) {
	inspection_fromFile_data, err_fromInspection_data := readInspection(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromInspection_data != nil {
		return models.Empty{}, err_fromInspection_data
	}
	directory_fromFile_data, unit_fromDirectory_data, err_fromUnit_data := readUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromUnit_data != nil {
		return models.Empty{}, err_fromUnit_data
	}
	if !matchesDraft(unit_fromDirectory_data, key_fromRoute_data, inspection_fromFile_data) {
		return models.Empty{}, models.Conflict_fromState_model
	}
	tenancy_fromFile_data, err_fromTenancy_data := readTenancy(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data)
	if err_fromTenancy_data != nil {
		return models.Empty{}, err_fromTenancy_data
	}
	path_toRemove_data := visitPath(key_fromRoute_data)
	if key_fromRoute_data.Visit_fromRoute_model == "move-in" {
		path_toRemove_data = tenancyPath(key_fromRoute_data)
		unit_fromDirectory_data.Incoming_fromFile_model = nil
		unit_fromDirectory_data.Status_fromFile_model = "move_out_final"
	} else if tenancy_fromFile_data.MoveOut_fromFile_model != nil {
		unit_fromDirectory_data.Status_fromFile_model = "move_out_pending"
	} else {
		unit_fromDirectory_data.Status_fromFile_model = "move_in_final"
	}
	if err_fromDelete_data := removePath(ctx_fromRequest_data, tx_fromStore_data, path_toRemove_data); err_fromDelete_data != nil {
		return models.Empty{}, err_fromDelete_data
	}
	return models.Empty{}, saveUnit(ctx_fromRequest_data, tx_fromStore_data, key_fromRoute_data, directory_fromFile_data, unit_fromDirectory_data)
}
