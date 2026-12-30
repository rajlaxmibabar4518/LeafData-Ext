
import { useEffect, useState } from "react";

const DATABASE_LABELS = {
  mysql: "MySQL",
  postgresql: "PostgreSQL",
  mongodb: "MongoDB",
  mariadb: "MariaDB",
  sqlite: "SQLite",
  csv: "CSV",
  leafdata: "LeafData",
  file: "File Storage",
};

function Results() {
  const [result, setResult] = useState(null);

  useEffect(() => {
    loadResult();
  }, []);

  // Load latest migration result
  const loadResult = () => {
    try {
      const savedResult = localStorage.getItem(
        "pipelineResult"
      );

      if (savedResult) {
        setResult(JSON.parse(savedResult));
      }
    } catch (error) {
      console.error("Unable to load migration result:", error);
      setResult(null);
    }
  };

  // Empty state
  if (!result) {
    return (
      <div className="tool-page">
        <div className="tool-header">
          <div>
            <span className="page-label">
              MIGRATION OUTPUT
            </span>

            <h2>Migration Results</h2>

            <p>
              Review your latest database or file migration.
            </p>
          </div>

          <div className="tool-header-icon">
            ▥
          </div>
        </div>

        <div className="empty-result">
          <div>📊</div>

          <h3>No Results Available</h3>

          <p>
            Run a database or file migration first to
            see the results here.
          </p>
        </div>
      </div>
    );
  }

  // Migration type
  const isFileMigration =
    result.migration_type === "file" ||
    result.source_type === "file";

  // Format database names
  const getDatabaseName = (name) => {
    if (!name) return "N/A";

    return (
      DATABASE_LABELS[String(name).toLowerCase()] ||
      name
    );
  };

  // Source information
  const sourceDetails = result.source_details || result.source || {};

  const sourceName =
    result.source_table ||
    sourceDetails.table ||
    sourceDetails.collection ||
    "N/A";

  const sourceDatabase = isFileMigration
    ? "File"
    : getDatabaseName(
        sourceDetails.type ||
        result.source_database ||
        result.source_type
      );

  const sourceDatabaseName =
    sourceDetails.database ||
    result.source_database_name ||
    result.database ||
    "N/A";

  const sourceKeyField =
    sourceDetails.key_field ||
    result.key_field ||
    "N/A";

  // Destination information
  const loaded = result.loaded || {};

  // Per-branch destination metadata returned by the executor.
  const loadedDestinationDetails = Object.entries(loaded).map(
    ([branch, details]) => ({
      branch,
      destinationType: getDatabaseName(details?.destination),
      database: details?.database || "N/A",
      table: details?.table || details?.collection || details?.path || "N/A",
      count: Number(details?.count || 0),
    })
  );

  // Branch results
  const branches = result.branches || {};

  // Destination summary
  const destinationSummary = {};

  Object.entries(loaded).forEach(([branch, value]) => {
    if (!value || typeof value !== "object") return;

    // Format 1: { branch: { destination: "mongodb", count: 3 } }
    if (
      value.destination &&
      value.count !== undefined
    ) {
      const destination = getDatabaseName(
        value.destination
      );

      destinationSummary[destination] =
        (destinationSummary[destination] || 0) +
        Number(value.count || 0);

      return;
    }

    // Format 2: { files: { destination: "leafdata", count: 1 } }
    Object.entries(value).forEach(([key, details]) => {
      if (
        details &&
        typeof details === "object" &&
        details.destination &&
        details.count !== undefined
      ) {
        const destination = getDatabaseName(
          details.destination
        );

        destinationSummary[destination] =
          (destinationSummary[destination] || 0) +
          Number(details.count || 0);
      }
    });
  });

  const destinationEntries =
    Object.entries(destinationSummary);

  const destinationTotal =
    destinationEntries.reduce(
      (total, [, count]) => total + count,
      0
    );

  // File migration details
  const fileDetails = result.file_details || {};

  const transferredFiles =
    fileDetails.transferred_files || [];

  const failedFiles =
    fileDetails.failed_files || [];

  const transferredCount =
    branches.transferred ??
    result.valid_records ??
    transferredFiles.length;

  const failedCount =
    branches.failed ??
    result.invalid_records ??
    failedFiles.length;

  // Performance metrics.
  // File migration APIs return the metrics under `performance`.
  // These fallbacks also support older or wrapped result payloads.
  const performance =
    result.performance ||
    result.performance_metrics ||
    result.file_details?.performance ||
    result.data?.performance ||
    result.result?.performance ||
    {};

  const executionTime =
    performance.execution_time_seconds ??
    performance.execution_time ??
    result.execution_time_seconds;

  const throughputValue = isFileMigration
    ? (
        performance.throughput_files_per_second ??
        performance.throughput_records_per_second ??
        performance.throughput
      )
    : (
        performance.throughput_records_per_second ??
        performance.throughput_files_per_second ??
        performance.throughput
      );

  const throughputUnit = isFileMigration ? "files/sec" : "records/sec";

  const performanceSuccessRate =
    performance.success_rate_percentage ??
    performance.success_rate ??
    result.success_rate_percentage;

  const memoryBefore =
    performance.memory_before_mb ??
    performance.memory_before;

  const memoryAfter =
    performance.memory_after_mb ??
    performance.memory_after;

  const successRate =
    Number(result.total_extracted) > 0
      ? Math.round(
          (Number(result.valid_records || 0) /
            Number(result.total_extracted)) *
            100
        )
      : 0;

  // Date and time
  const getDate = () => {
    const dateValue =
      result.migration_date ||
      result.recorded_at ||
      result.timestamp ||
      result.created_at;

    if (!dateValue) return "Not available";

    const date = new Date(dateValue);

    return Number.isNaN(date.getTime())
      ? "Not available"
      : date.toLocaleString();
  };

  // Status
  const isCompleted =
    (result.status || "Completed").toLowerCase() ===
    "completed";

  // Format file metadata safely
  const getFileData = (file) => {
    if (typeof file === "string") {
      return {
        original_filename: file,
        migrated_filename: "N/A",
        file_type: "N/A",
        status: "Success",
      };
    }

    return file || {};
  };

  return (
    <div className="tool-page">

      {/* Header */}

      <div className="tool-header">
        <div>
          <span className="page-label">
            MIGRATION OUTPUT
          </span>

          <h2>Migration Results</h2>

          <p>
            Detailed results from your latest{" "}
            {isFileMigration
              ? "file migration."
              : "database migration."}
          </p>
        </div>

        <div
          className="completed-badge"
          style={{
            background: isCompleted ? "#dcfce7" : "#fee2e2",
            color: isCompleted ? "#15803d" : "#b91c1c",
          }}
        >
          {isCompleted ? "✓ Completed" : "✕ Failed"}
        </div>
      </div>

      {/* Pipeline Information */}

      <div className="result-pipeline-banner">
        <div>
          <span>PIPELINE</span>
          <strong>{result.pipeline || "Migration"}</strong>
        </div>

        <div>
          <span>SOURCE</span>
          <strong>{sourceName}</strong>
        </div>

        <div>
          <span>SOURCE TYPE</span>
          <strong>{sourceDatabase}</strong>
        </div>

        <div className="success-rate">
          <span>
            {isFileMigration
              ? "TRANSFER RATE"
              : "VALIDATION RATE"}
          </span>

          <strong>
            {isFileMigration
              ? Number(result.total_extracted) > 0
                ? Math.round(
                    (transferredCount /
                      result.total_extracted) *
                      100
                  )
                : 0
              : successRate}
            %
          </strong>
        </div>
      </div>

      {/* Migration Summary */}

      <h3 className="results-section-title">
        {isFileMigration
          ? "File Migration Summary"
          : "Migration Summary"}
      </h3>

      <div className="result-stat-grid">

        <div className="result-stat-card blue">
          <span className="result-card-icon">📦</span>
          <span>
            {isFileMigration ? "Total Files" : "Total Records"}
          </span>
          <strong>{result.total_extracted ?? 0}</strong>
        </div>

        <div className="result-stat-card green">
          <span className="result-card-icon">✓</span>
          <span>
            {isFileMigration ? "Transferred" : "Valid Records"}
          </span>
          <strong>
            {isFileMigration
              ? transferredCount
              : result.valid_records ?? 0}
          </strong>
        </div>

        <div className="result-stat-card red">
          <span className="result-card-icon">!</span>
          <span>
            {isFileMigration ? "Failed Files" : "Invalid Records"}
          </span>
          <strong>
            {isFileMigration
              ? failedCount
              : result.invalid_records ?? 0}
          </strong>
        </div>

        <div className="result-stat-card blue">
          <span className="result-card-icon">📥</span>
          <span>
            {isFileMigration ? "Files Loaded" : "Invalid Loaded"}
          </span>
          <strong>
            {isFileMigration
              ? destinationTotal || transferredCount
              : result.invalid_loaded ?? 0}
          </strong>
        </div>

      </div>

      {/* Branch-wise Results */}

      {Object.keys(branches).length > 0 && (
        <>
          <h3 className="results-section-title">
            {isFileMigration
              ? "File Transfer Results"
              : "Branch-wise Results"}
          </h3>

          <div className="result-stat-grid">
            {Object.entries(branches).map(
              ([branch, count]) => (
                <div
                  className="result-stat-card blue"
                  key={branch}
                >
                  <span className="result-card-icon">
                    {isFileMigration ? "📁" : "↗"}
                  </span>

                  <span>
                    {branch.replace(/_/g, " ")}
                  </span>

                  <strong>{count}</strong>
                </div>
              )
            )}
          </div>
        </>
      )}

      {/* Destination Results */}

      <h3 className="results-section-title">
        Destination Database Results
      </h3>

      {destinationEntries.length > 0 ? (
        <div className="result-destination-grid">
          {destinationEntries.map(
            ([destination, count]) => (
              <div
                className="result-destination-card"
                key={destination}
              >
                <div className="destination-big-icon mongo">
                  {destination === "CSV"
                    ? "📄"
                    : destination === "File Storage"
                      ? "📁"
                      : "🗄"}
                </div>

                <div>
                  <span>{destination}</span>
                  <strong>{count}</strong>
                  <small>
                    {isFileMigration
                      ? "files transferred"
                      : "records migrated"}
                  </small>
                </div>

                <div className="destination-status">
                  ✓
                </div>
              </div>
            )
          )}
        </div>
      ) : (
        <div className="details-card">
          <p>
            Destination information is not available
            in this migration response.
          </p>
        </div>
      )}

      {/* Detailed Destination Information */}

      {!isFileMigration && loadedDestinationDetails.length > 0 && (
        <div className="details-card">
          <h3>Destination Details</h3>

          <div className="destination-details-grid">
            {loadedDestinationDetails.map((destination) => (
              <div
                className="destination-detail-card"
                key={destination.branch}
              >
                <div className="destination-detail-heading">
                  <strong>
                    {destination.branch.replace(/_/g, " ")}
                  </strong>
                  <span>{destination.count} records loaded</span>
                </div>

                <div className="details-grid">
                  <div>
                    <span>Destination Type</span>
                    <strong>{destination.destinationType}</strong>
                  </div>

                  <div>
                    <span>Destination Database</span>
                    <strong>{destination.database}</strong>
                  </div>

                  <div>
                    <span>
                      {destination.destinationType === "MongoDB"
                        ? "Destination Collection"
                        : destination.destinationType === "CSV"
                          ? "Output Path"
                          : "Destination Table"}
                    </span>
                    <strong>{destination.table}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* File Migration Details */}

      {isFileMigration && (
        <div className="details-card">
          <h3>File Migration Details</h3>

          <div className="details-grid">
            <div>
              <span>Source File</span>
              <strong>{sourceName}</strong>
            </div>

            <div>
              <span>Destination Type</span>
              <strong>
                {getDatabaseName(result.destination_type)}
              </strong>
            </div>

            <div>
              <span>Destination Collection</span>
              <strong>
                {result.destination_collection || "N/A"}
              </strong>
            </div>

            <div>
              <span>Transferred Files</span>
              <strong>{transferredCount}</strong>
            </div>

            <div>
              <span>Failed Files</span>
              <strong>{failedCount}</strong>
            </div>

            <div>
              <span>Invalid Loaded</span>
              <strong>{result.invalid_loaded ?? 0}</strong>
            </div>
          </div>

          {/* Transferred Files */}

          {transferredFiles.length > 0 && (
            <>
              <h3>Transferred Files</h3>

              <div className="transferred-files-list">
                {transferredFiles.map((file, index) => {
                  const fileData = getFileData(file);

                  return (
                    <div
                      className="details-card"
                      key={index}
                    >
                      <div className="details-grid">
                        <div>
                          <span>Original Filename</span>
                          <strong>
                            {fileData.original_filename || "N/A"}
                          </strong>
                        </div>

                        <div>
                          <span>Migrated Filename</span>
                          <strong>
                            {fileData.migrated_filename || "N/A"}
                          </strong>
                        </div>

                        <div>
                          <span>File Type</span>
                          <strong>
                            {fileData.file_type || "N/A"}
                          </strong>
                        </div>

                        <div>
                          <span>Status</span>
                          <strong
                            style={{
                              color:
                                (fileData.status || "success").toLowerCase() ===
                                "success"
                                  ? "#16a34a"
                                  : "#dc2626",
                            }}
                          >
                            {fileData.status || "Success"}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Failed Files */}

          {failedFiles.length > 0 && (
            <>
              <h3>Failed Files</h3>

              {failedFiles.map((file, index) => {
                const fileData = getFileData(file);

                return (
                  <div className="details-card" key={index}>
                    <strong>
                      {fileData.original_filename ||
                        fileData.filename ||
                        "Unknown file"}
                    </strong>

                    <p>
                      {fileData.error || "Migration failed"}
                    </p>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* Database Details */}

      {!isFileMigration && (
        <div className="details-card">
          <h3>Pipeline Details</h3>

          <div className="details-grid">
            <div>
              <span>Source Type</span>
              <strong>{sourceDatabase}</strong>
            </div>

            <div>
              <span>Source Database Name</span>
              <strong>{sourceDatabaseName}</strong>
            </div>

            <div>
              <span>Source Table / Collection</span>
              <strong>{sourceName}</strong>
            </div>

            <div>
              <span>Primary Key</span>
              <strong>{sourceKeyField}</strong>
            </div>

            <div>
              <span>Valid Records</span>
              <strong>{result.valid_records ?? 0}</strong>
            </div>

            <div>
              <span>Invalid Records</span>
              <strong>{result.invalid_records ?? 0}</strong>
            </div>

            <div>
              <span>Invalid Records Loaded</span>
              <strong>{result.invalid_loaded ?? 0}</strong>
            </div>

            <div>
              <span>Total Destination Records</span>
              <strong>{destinationTotal}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Execution Information */}

      <div className="details-card">
        <h3>Execution Information</h3>

        <div className="details-grid">
          <div>
            <span>Migration Date</span>
            <strong>{getDate()}</strong>
          </div>

          <div>
            <span>Execution Time</span>
            <strong>
              {executionTime != null
                ? `${executionTime} seconds`
                : "Not available"}
            </strong>
          </div>

          <div>
            <span>Throughput</span>
            <strong>
              {throughputValue != null
                ? `${throughputValue} ${throughputUnit}`
                : "Not available"}
            </strong>
          </div>

          <div>
            <span>Success Rate</span>
            <strong>
              {performanceSuccessRate != null
                ? `${performanceSuccessRate}%`
                : `${successRate}%`}
            </strong>
          </div>

          <div>
            <span>Memory Before</span>
            <strong>
              {memoryBefore != null
                ? `${memoryBefore} MB`
                : "Not available"}
            </strong>
          </div>

          <div>
            <span>Memory After</span>
            <strong>
              {memoryAfter != null
                ? `${memoryAfter} MB`
                : "Not available"}
            </strong>
          </div>
        </div>
      </div>

    </div>
  );
}

export default Results;
