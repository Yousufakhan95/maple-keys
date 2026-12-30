package data

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path"
	"slices"
	"strconv"
	"strings"

	"patry-hackathon/backend/internal/features/inspection/models"
)

type Store struct {
	directory_fromConfig_data string
	gate_forAccess_data       chan struct{}
}

func NewStore(directory_fromConfig_data string) *Store {
	return &Store{directory_fromConfig_data, make(chan struct{}, 1)}
}

type transaction struct {
	root_fromStore_data        *os.Root
	changes_fromOperation_data []change
}

type change struct {
	Path_fromOperation_data   string `json:"path"`
	Delete_fromOperation_data bool   `json:"delete"`
	Bytes_fromOperation_data  []byte `json:"-"`
}

func Bind[I, O any](store_fromConfig_data *Store, operation_fromFeature_data func(context.Context, *transaction, models.Key, I) (O, error)) func(context.Context, models.Key, I) (O, error) {
	return func(ctx_fromRequest_data context.Context, key_fromRoute_data models.Key, input_fromRequest_data I) (O, error) {
		return execute(ctx_fromRequest_data, key_fromRoute_data, input_fromRequest_data, store_fromConfig_data, operation_fromFeature_data)
	}
}

func execute[I, O any](ctx_fromRequest_data context.Context, key_fromRoute_data models.Key, input_fromRequest_data I, store_fromConfig_data *Store, operation_fromFeature_data func(context.Context, *transaction, models.Key, I) (O, error)) (O, error) {
	var zero_forFailure_data O
	select {
	case <-ctx_fromRequest_data.Done():
		return zero_forFailure_data, ctx_fromRequest_data.Err()
	case store_fromConfig_data.gate_forAccess_data <- struct{}{}:
	}
	defer func() { <-store_fromConfig_data.gate_forAccess_data }()
	if store_fromConfig_data.directory_fromConfig_data == "" {
		return zero_forFailure_data, errors.New("no data directory")
	}
	root_fromStore_data, err_fromRoot_data := os.OpenRoot(store_fromConfig_data.directory_fromConfig_data)
	if err_fromRoot_data != nil {
		return zero_forFailure_data, err_fromRoot_data
	}
	tx_forRequest_data := &transaction{root_fromStore_data: root_fromStore_data}
	if err_fromRecovery_data := tx_forRequest_data.recoverChanges(ctx_fromRequest_data); err_fromRecovery_data != nil {
		return zero_forFailure_data, errors.Join(err_fromRecovery_data, root_fromStore_data.Close())
	}
	output_fromOperation_data, err_fromOperation_data := operation_fromFeature_data(ctx_fromRequest_data, tx_forRequest_data, key_fromRoute_data, input_fromRequest_data)
	if err_fromOperation_data == nil && len(tx_forRequest_data.changes_fromOperation_data) > 0 {
		err_fromOperation_data = tx_forRequest_data.commitChanges(ctx_fromRequest_data)
	}
	return output_fromOperation_data, errors.Join(err_fromOperation_data, root_fromStore_data.Close())
}

const (
	pending_forCommit_data  = ".inspection-pending"
	manifest_forCommit_data = "changes.json"
)

func (tx_fromStore_data *transaction) commitChanges(ctx_fromRequest_data context.Context) error {
	root_fromStore_data := tx_fromStore_data.root_fromStore_data
	stage_forCommit_data := ".inspection-" + newID()
	if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
		return err_fromContext_data
	}
	if err_fromStage_data := root_fromStore_data.Mkdir(stage_forCommit_data, 0700); err_fromStage_data != nil {
		return err_fromStage_data
	}
	if err_fromWrite_data := tx_fromStore_data.stageChanges(ctx_fromRequest_data, stage_forCommit_data); err_fromWrite_data != nil {
		return errors.Join(err_fromWrite_data, root_fromStore_data.RemoveAll(stage_forCommit_data))
	}
	return tx_fromStore_data.applyChanges(ctx_fromRequest_data)
}

func (tx_fromStore_data *transaction) stageChanges(ctx_fromRequest_data context.Context, stage_forCommit_data string) error {
	root_fromStore_data := tx_fromStore_data.root_fromStore_data
	for index_fromChanges_data, change_fromList_data := range tx_fromStore_data.changes_fromOperation_data {
		if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
			return err_fromContext_data
		}
		if change_fromList_data.Delete_fromOperation_data {
			continue
		}
		if err_fromWrite_data := root_fromStore_data.WriteFile(path.Join(stage_forCommit_data, strconv.Itoa(index_fromChanges_data)), change_fromList_data.Bytes_fromOperation_data, 0600); err_fromWrite_data != nil {
			return err_fromWrite_data
		}
	}
	manifest_fromChanges_data, err_fromJSON_data := json.Marshal(tx_fromStore_data.changes_fromOperation_data)
	if err_fromJSON_data != nil {
		return err_fromJSON_data
	}
	if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
		return err_fromContext_data
	}
	if err_fromManifest_data := root_fromStore_data.WriteFile(path.Join(stage_forCommit_data, manifest_forCommit_data), manifest_fromChanges_data, 0600); err_fromManifest_data != nil {
		return err_fromManifest_data
	}
	if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
		return err_fromContext_data
	}
	return root_fromStore_data.Rename(stage_forCommit_data, pending_forCommit_data)
}

func (tx_fromStore_data *transaction) recoverChanges(ctx_fromRequest_data context.Context) error {
	changes_fromDisk_data, err_fromRead_data := readJSON[[]change](ctx_fromRequest_data, tx_fromStore_data, pending_forCommit_data+"/"+manifest_forCommit_data)
	if errors.Is(err_fromRead_data, models.Missing_fromLookup_model) {
		return nil
	}
	if err_fromRead_data != nil {
		return err_fromRead_data
	}
	tx_fromStore_data.changes_fromOperation_data = changes_fromDisk_data
	if err_fromApply_data := tx_fromStore_data.applyChanges(ctx_fromRequest_data); err_fromApply_data != nil {
		return err_fromApply_data
	}
	tx_fromStore_data.changes_fromOperation_data = nil
	return nil
}

func (tx_fromStore_data *transaction) applyChanges(ctx_fromRequest_data context.Context) error {
	root_fromStore_data := tx_fromStore_data.root_fromStore_data
	for index_fromChanges_data, change_fromList_data := range tx_fromStore_data.changes_fromOperation_data {
		if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
			return err_fromContext_data
		}
		target_fromChange_data := change_fromList_data.Path_fromOperation_data
		allowed_fromTarget_data := strings.HasPrefix(target_fromChange_data, "properties/") || target_fromChange_data == "properties.json" && !change_fromList_data.Delete_fromOperation_data
		if !fs.ValidPath(target_fromChange_data) || !allowed_fromTarget_data {
			return errors.New("invalid pending change")
		}
		if change_fromList_data.Delete_fromOperation_data {
			if err_fromDelete_data := root_fromStore_data.RemoveAll(target_fromChange_data); err_fromDelete_data != nil {
				return err_fromDelete_data
			}
			continue
		}
		source_fromStage_data := path.Join(pending_forCommit_data, strconv.Itoa(index_fromChanges_data))
		if err_fromDir_data := root_fromStore_data.MkdirAll(path.Dir(target_fromChange_data), 0700); err_fromDir_data != nil {
			return err_fromDir_data
		}
		if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
			return err_fromContext_data
		}
		if err_fromRename_data := root_fromStore_data.Rename(source_fromStage_data, target_fromChange_data); err_fromRename_data != nil {
			if !errors.Is(err_fromRename_data, fs.ErrNotExist) {
				return err_fromRename_data
			}
			if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
				return err_fromContext_data
			}
			if _, err_fromStat_data := root_fromStore_data.Stat(target_fromChange_data); err_fromStat_data != nil {
				return err_fromStat_data
			}
		}
	}
	if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
		return err_fromContext_data
	}
	return root_fromStore_data.RemoveAll(pending_forCommit_data)
}

func readFile(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string) ([]byte, error) {
	if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
		return nil, err_fromContext_data
	}
	bytes_fromFile_data, err_fromRead_data := tx_fromStore_data.root_fromStore_data.ReadFile(path_fromKey_data)
	if errors.Is(err_fromRead_data, fs.ErrNotExist) {
		return nil, models.Missing_fromLookup_model
	}
	return bytes_fromFile_data, err_fromRead_data
}

func readJSON[T any](ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string) (T, error) {
	var record_fromFile_data T
	bytes_fromFile_data, err_fromRead_data := readFile(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data)
	if err_fromRead_data != nil {
		return record_fromFile_data, err_fromRead_data
	}
	err_fromJSON_data := json.Unmarshal(bytes_fromFile_data, &record_fromFile_data)
	return record_fromFile_data, err_fromJSON_data
}

func listFiles(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string) ([]string, error) {
	if err_fromContext_data := ctx_fromRequest_data.Err(); err_fromContext_data != nil {
		return nil, err_fromContext_data
	}
	files_fromDirectory_data, err_fromList_data := fs.ReadDir(tx_fromStore_data.root_fromStore_data.FS(), path_fromKey_data)
	if errors.Is(err_fromList_data, fs.ErrNotExist) {
		return nil, nil
	}
	if err_fromList_data != nil {
		return nil, err_fromList_data
	}
	names_fromFiles_data := make([]string, len(files_fromDirectory_data))
	for index_fromList_data, file_fromList_data := range files_fromDirectory_data {
		names_fromFiles_data[index_fromList_data] = file_fromList_data.Name()
	}
	return names_fromFiles_data, nil
}

func writeJSON[T any](ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string, value_fromOperation_data T) error {
	bytes_fromJSON_data, err_fromJSON_data := json.MarshalIndent(value_fromOperation_data, "", "  ")
	if err_fromJSON_data != nil {
		return err_fromJSON_data
	}
	return writeFile(ctx_fromRequest_data, tx_fromStore_data, path_fromKey_data, append(bytes_fromJSON_data, '\n'))
}

func writeFile(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string, bytes_fromOperation_data []byte) error {
	tx_fromStore_data.changes_fromOperation_data = append(tx_fromStore_data.changes_fromOperation_data, change{Path_fromOperation_data: path_fromKey_data, Bytes_fromOperation_data: bytes_fromOperation_data})
	return ctx_fromRequest_data.Err()
}

func removePath(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, path_fromKey_data string) error {
	tx_fromStore_data.changes_fromOperation_data = append(tx_fromStore_data.changes_fromOperation_data, change{Path_fromOperation_data: path_fromKey_data, Delete_fromOperation_data: true})
	return ctx_fromRequest_data.Err()
}

func unitPath(key_fromRoute_data models.Key) string {
	return path.Join("properties", key_fromRoute_data.Property_fromRoute_model, "units", key_fromRoute_data.Unit_fromRoute_model)
}

func tenancyPath(key_fromRoute_data models.Key) string {
	return path.Join(unitPath(key_fromRoute_data), "tenancies", key_fromRoute_data.Tenancy_fromRoute_model)
}

func visitPath(key_fromRoute_data models.Key) string {
	if key_fromRoute_data.Visit_fromRoute_model == "turnover" {
		return path.Join(unitPath(key_fromRoute_data), "turnovers", "after-"+key_fromRoute_data.Tenancy_fromRoute_model)
	}
	return path.Join(tenancyPath(key_fromRoute_data), key_fromRoute_data.Visit_fromRoute_model)
}

func readInspection(ctx_fromRequest_data context.Context, tx_fromStore_data *transaction, key_fromRoute_data models.Key) (models.Inspection, error) {
	inspection_fromFile_data, err_fromRead_data := readJSON[models.Inspection](ctx_fromRequest_data, tx_fromStore_data, visitPath(key_fromRoute_data)+"/inspection.json")
	if err_fromRead_data != nil {
		return models.Inspection{}, err_fromRead_data
	}
	if inspection_fromFile_data.Tenancy_fromFile_model != key_fromRoute_data.Tenancy_fromRoute_model || inspection_fromFile_data.Type_fromFile_model != key_fromRoute_data.Visit_fromRoute_model {
		return models.Inspection{}, errors.New("inconsistent inspection")
	}
	if inspection_fromFile_data.Status_fromFile_model == "" {
		inspection_fromFile_data.Status_fromFile_model = "final"
	}
	return inspection_fromFile_data, nil
}

func itemIndex(inspection_fromFile_data models.Inspection, id_fromRoute_data int) (int, error) {
	index_fromItems_data := slices.IndexFunc(inspection_fromFile_data.Items_fromFile_model, func(item_fromList_data models.Item) bool {
		return item_fromList_data.ID_fromFile_model == id_fromRoute_data
	})
	if index_fromItems_data < 0 {
		return 0, models.Missing_fromLookup_model
	}
	return index_fromItems_data, nil
}

func newID() string {
	var id_fromRandom_data [12]byte
	rand.Read(id_fromRandom_data[:])
	return hex.EncodeToString(id_fromRandom_data[:])
}
