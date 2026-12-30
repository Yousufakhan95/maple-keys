package data

import (
	"context"
	"os"

	"patry-hackathon/backend/internal/features/status/models"
)

type Directory string

func (directory_fromConfig_data Directory) ReadStatus(ctx_fromRequest_data context.Context) (models.Status, error) {
	if cancelErr_fromContext_data := ctx_fromRequest_data.Err(); cancelErr_fromContext_data != nil {
		return models.Status{}, cancelErr_fromContext_data
	}
	if directory_fromConfig_data == "" {
		return models.Status{}, nil
	}

	root_fromDirectory_data, openErr_fromDirectory_data := os.OpenRoot(string(directory_fromConfig_data))
	if openErr_fromDirectory_data != nil {
		return models.Status{}, openErr_fromDirectory_data
	}
	if closeErr_fromRoot_data := root_fromDirectory_data.Close(); closeErr_fromRoot_data != nil {
		return models.Status{}, closeErr_fromRoot_data
	}
	return models.Status{DataReady_fromDirectory_model: true}, nil
}
