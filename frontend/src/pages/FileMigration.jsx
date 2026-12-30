
import { useState } from "react";

const BASE_URL = import.meta.env.VITE_API_URL;

const MAX_FILE_SIZE = 100 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".gif", ".bmp",
  ".webp", ".tiff", ".mp4", ".avi", ".mov",
  ".mkv", ".wmv", ".flv", ".webm", ".pdf"
];

function FileMigration() {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadResult, setUploadResult] = useState(null);
  const [migrationResult, setMigrationResult] = useState(null);

  // Filenames uploaded in the current batch only
  const [uploadedFileNames, setUploadedFileNames] = useState([]);

  const [uploading, setUploading] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // -----------------------------------------
  // Select files
  // -----------------------------------------

  const handleFileSelection = (event) => {
    const files = Array.from(event.target.files || []);

    const validFiles = [];
    const errors = [];

    files.forEach((file) => {
      const extension =
        "." + file.name.split(".").pop().toLowerCase();

      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        errors.push(`${file.name}: Unsupported file type.`);
      } else if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: File exceeds 100 MB.`);
      } else {
        validFiles.push(file);
      }
    });

    setSelectedFiles((previous) => {
      const existingNames = new Set(
        previous.map((file) => file.name)
      );

      const newFiles = validFiles.filter(
        (file) => !existingNames.has(file.name)
      );

      return [...previous, ...newFiles];
    });

    setError(errors.join("\n"));
    setMessage("");
    setUploadResult(null);
    setMigrationResult(null);
    setUploadedFileNames([]);

    event.target.value = "";
  };

  // -----------------------------------------
  // Remove selected file
  // -----------------------------------------

  const removeFile = (index) => {
    setSelectedFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );

    setUploadResult(null);
    setMigrationResult(null);
    setUploadedFileNames([]);
    setMessage("");
  };

  // -----------------------------------------
  // Upload files
  // -----------------------------------------

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      setError("Please select at least one file.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");
    setUploadResult(null);
    setMigrationResult(null);
    setUploadedFileNames([]);

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Please log in before uploading files.");
        return;
      }

      const formData = new FormData();

      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });

      const response = await fetch(
        `${BASE_URL}/files/upload`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "File upload failed."
        );
      }

      setUploadResult(data);

      // Store only filenames returned by this upload
      const currentBatchNames = (data.uploaded_files || [])
        .map((file) => file.stored_name)
        .filter(Boolean);

      setUploadedFileNames(currentBatchNames);

      if (data.total_uploaded > 0) {
        setMessage(
          `${data.total_uploaded} file(s) uploaded successfully.`
        );

        // Clear selected browser files after successful upload.
        // Upload results remain visible in the interface.
        setSelectedFiles([]);
      }

      if (data.total_rejected > 0) {
        setError(
          (data.rejected_files || [])
            .map(
              (file) =>
                `${file.file_name}: ${file.reason}`
            )
            .join("\n")
        );
      }

    } catch (err) {
      setError(err.message);

    } finally {
      setUploading(false);
    }
  };

  // -----------------------------------------
  // Save successful file migration to history
  // -----------------------------------------

  const saveFileMigrationHistory = (data) => {

    // Preserve the complete backend response, including
    // the nested performance object.
    const fileMigrationRecord = {
      ...data,

      migration_type: "file",
      pipeline: data.pipeline || "File Migration",

      source_type: "file",
      source_table: uploadedFileNames.join(", "),

      destination_type: data.destination_type || "File Storage",
      destination_collection:
        data.destination_collection || data.collection || "",

      total_extracted: Number(
        data.total_extracted ?? 0
      ),

      valid_records: Number(
        data.total_transferred ?? 0
      ),

      invalid_records: Number(
        data.total_failed ?? 0
      ),

      invalid_loaded: 0,

      branches: {
        ...(data.branches || {}),
        transferred: Number(
          data.total_transferred ?? 0
        ),
        failed: Number(
          data.total_failed ?? 0
        )
      },

      loaded: {
        files: {
          destination: data.destination_type || "File Storage",
          count: Number(
            data.total_transferred ?? 0
          )
        }
      },

      file_details: {
        transferred_files: data.transferred_files || [],
        failed_files: data.failed_files || [],
        metadata_saved: data.metadata_saved || 0
      },

      // IMPORTANT: Save backend performance metrics.
      performance: data.performance || {},

      status: data.status || "Completed",

      // Preserve actual backend migration date.
      recorded_at:
        data.recorded_at || new Date().toISOString()
    };

    // Save the latest migration result
    localStorage.setItem(
      "pipelineResult",
      JSON.stringify(fileMigrationRecord)
    );

    // Read existing migration history
    let existingHistory = [];

    try {
      existingHistory = JSON.parse(
        localStorage.getItem("pipelineHistory") || "[]"
      );

      if (!Array.isArray(existingHistory)) {
        existingHistory = [];
      }

    } catch {
      existingHistory = [];
    }

    // Add the new file migration
    existingHistory.push(fileMigrationRecord);

    localStorage.setItem(
      "pipelineHistory",
      JSON.stringify(existingHistory)
    );
  };

  // -----------------------------------------
  // Run migration - CURRENT BATCH ONLY
  // -----------------------------------------

  const handleMigration = async () => {
    if (uploadedFileNames.length === 0) {
      setError(
        "Please upload files before starting migration."
      );
      return;
    }

    setMigrating(true);
    setError("");
    setMessage("");
    setMigrationResult(null);

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Please log in before migrating files.");
        return;
      }

      const response = await fetch(
        `${BASE_URL}/files/migrate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            file_names: uploadedFileNames
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "File migration failed."
        );
      }

      // Check that the backend returned performance metrics.
      console.log("File migration API response:", data);
      console.log("File migration performance:", data.performance);

      // Update migration result on screen
      setMigrationResult(data);
      setMessage(data.message || "Migration completed.");

      // Save complete result, including performance, to localStorage
      saveFileMigrationHistory(data);

      // Clear the current batch only after successful migration
      setUploadedFileNames([]);

    } catch (err) {
      setError(err.message);

      // Keep uploadedFileNames so the user can retry.

    } finally {
      setMigrating(false);
    }
  };

  // -----------------------------------------
  // Format file size
  // -----------------------------------------

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(2)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // -----------------------------------------
  // UI
  // -----------------------------------------

  return (
    <div className="tool-page file-migration-page">

      <div className="tool-header">

        <div>
          <span className="page-label">
            UNSTRUCTURED DATA
          </span>

          <h2>File Migration</h2>

          <p>
            Upload images, videos and documents and migrate
            them to organized storage.
          </p>
        </div>

        <div className="tool-header-icon">
          📁
        </div>

      </div>

      {/* File selection */}

      <div className="file-upload-card">

        <h3>Select Files</h3>

        <p>
          Supported formats: JPG, PNG, GIF, MP4, AVI, MOV,
          MKV, WEBM and PDF.
        </p>

        <p>
          Maximum size: 100 MB per file.
        </p>

        <input
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.gif,.bmp,.webp,.tiff,.mp4,.avi,.mov,.mkv,.wmv,.flv,.webm,.pdf"
          onChange={handleFileSelection}
          disabled={uploading || migrating}
        />

        {/* Selected files */}

        {selectedFiles.length > 0 && (
          <div className="selected-files">

            <h4>
              Selected Files ({selectedFiles.length})
            </h4>

            {selectedFiles.map((file, index) => (
              <div
                className="selected-file"
                key={`${file.name}-${index}`}
              >

                <span>📄</span>

                <div className="selected-file-info">
                  <strong>{file.name}</strong>
                  <small>{formatSize(file.size)}</small>
                </div>

                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  disabled={uploading || migrating}
                >
                  Remove
                </button>

              </div>
            ))}

          </div>
        )}

        {/* Upload button */}

        <button
          type="button"
          className="upload-files-btn"
          onClick={handleUpload}
          disabled={
            selectedFiles.length === 0 ||
            uploading ||
            migrating
          }
        >
          {uploading ? "Uploading..." : "⬆ Upload Files"}
        </button>

      </div>

      {/* Upload result */}

      {uploadResult && (
        <div className="upload-result-card">

          <h3>Upload Results</h3>

          <div className="file-statistics">

            <div>
              <strong>{uploadResult.total_uploaded}</strong>
              <span>Uploaded</span>
            </div>

            <div>
              <strong>{uploadResult.total_rejected}</strong>
              <span>Rejected</span>
            </div>

          </div>

          {uploadResult.uploaded_files?.map((file, index) => (
            <div className="upload-file-row" key={index}>
              <span>✓</span>
              <strong>{file.original_name}</strong>
              <small>{formatSize(file.size)}</small>
            </div>
          ))}

          {uploadResult.rejected_files?.map((file, index) => (
            <div
              className="upload-file-row rejected"
              key={index}
            >
              <span>✕</span>
              <strong>{file.file_name}</strong>
              <small>{file.reason}</small>
            </div>
          ))}

          {/* Migration button */}

          {uploadedFileNames.length > 0 && (
            <button
              type="button"
              className="migrate-files-btn"
              onClick={handleMigration}
              disabled={migrating || uploading}
            >
              {migrating
                ? "Migrating Files..."
                : "🚀 Start Migration"}
            </button>
          )}

        </div>
      )}

      {/* Success and error messages */}

      {message && (
        <div className="file-success-message">
          ✓ {message}
        </div>
      )}

      {error && (
        <div className="file-error-message">
          {error}
        </div>
      )}

      {/* Migration results */}

      {migrationResult && (
        <div className="migration-result-card">

          <h3>Migration Summary</h3>

          <div className="file-statistics">

            <div>
              <strong>
                {migrationResult.total_extracted}
              </strong>
              <span>Extracted</span>
            </div>

            <div>
              <strong>
                {migrationResult.total_transferred}
              </strong>
              <span>Transferred</span>
            </div>

            <div>
              <strong>
                {migrationResult.total_failed}
              </strong>
              <span>Failed</span>
            </div>

            <div>
              <strong>
                {migrationResult.metadata_saved}
              </strong>
              <span>Metadata Saved</span>
            </div>

          </div>

          <h4>Migrated Files</h4>

          {migrationResult.transferred_files?.map((file, index) => (
            <div
              className="migration-file-row"
              key={index}
            >

              <span>✓</span>

              <div>
                <strong>{file.migrated_filename}</strong>

                <small>
                  {file.file_type} · {file.status}
                </small>
              </div>

            </div>
          ))}

          {migrationResult.failed_files?.length > 0 && (
            <>
              <h4>Failed Files</h4>

              {migrationResult.failed_files.map((file, index) => (
                <div
                  className="migration-file-row failed"
                  key={index}
                >

                  <span>✕</span>

                  <div>
                    <strong>{file.file_name}</strong>
                    <small>{file.error}</small>
                  </div>

                </div>
              ))}
            </>
          )}

          <p>
            Destination: {migrationResult.database || "File Storage"}.
            Collection: {migrationResult.collection || migrationResult.destination_collection || "N/A"}.
          </p>

          <div className="file-success-message">
            ✓ File migration result saved to History.
          </div>

        </div>
      )}

    </div>
  );
}

export default FileMigration;
