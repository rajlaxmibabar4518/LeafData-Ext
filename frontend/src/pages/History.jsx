
import { useEffect, useState } from "react";

const DATABASE_LABELS = {
  mysql: "MySQL",
  postgresql: "PostgreSQL",
  mongodb: "MongoDB",
  mariadb: "MariaDB",
  sqlite: "SQLite",
  csv: "CSV",
  file: "File Storage",
};

function History() {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    loadHistory();
  }, []);

  // -----------------------------------------
  // Load migration history
  // -----------------------------------------

  const loadHistory = () => {
    try {
      const savedHistory = JSON.parse(
        localStorage.getItem("pipelineHistory") || "[]"
      );

      setHistory(
        Array.isArray(savedHistory) ? savedHistory : []
      );
    } catch (error) {
      console.error("Unable to load migration history:", error);
      setHistory([]);
    }
  };

  // -----------------------------------------
  // Clear history
  // -----------------------------------------

  const clearHistory = () => {
    const confirmed = window.confirm(
      "Are you sure you want to clear migration history?"
    );

    if (!confirmed) return;

    localStorage.removeItem("pipelineHistory");
    setHistory([]);
  };

  // -----------------------------------------
  // Database name formatting
  // -----------------------------------------

  const getDatabaseName = (name) => {
    if (!name) return "N/A";

    return (
      DATABASE_LABELS[name.toLowerCase()] ||
      name.toUpperCase()
    );
  };

  // -----------------------------------------
  // Get migration type
  // -----------------------------------------

  const getMigrationType = (item) => {
    if (
      item.migration_type === "file" ||
      item.source_type === "file"
    ) {
      return "File Migration";
    }

    return "Database Migration";
  };

  // -----------------------------------------
  // Get source information
  // -----------------------------------------

  const getSource = (item) => {
    if (getMigrationType(item) === "File Migration") {
      return item.source_table || "Uploaded Files";
    }

    const sourceType =
      item.source_database ||
      item.source?.type ||
      item.source_type;

    const sourceTable =
      item.source_table ||
      item.source?.table ||
      item.source?.collection;

    return [
      sourceType ? getDatabaseName(sourceType) : null,
      sourceTable,
    ]
      .filter(Boolean)
      .join(" / ") || "N/A";
  };

  // -----------------------------------------
  // Get destination counts dynamically
  // -----------------------------------------

  const getDestinationSummary = (item) => {
    const summary = {};

    Object.entries(item.loaded || {}).forEach(
      ([, value]) => {
        const destination = (
          value.destination || "unknown"
        ).toLowerCase();

        summary[destination] =
          (summary[destination] || 0) +
          Number(value.count || 0);
      }
    );

    return summary;
  };

  // -----------------------------------------
  // Get total destination count
  // -----------------------------------------

  const getDestinationTotal = (item) => {
    return Object.values(
      getDestinationSummary(item)
    ).reduce((total, count) => total + count, 0);
  };

  // -----------------------------------------
  // Get date and time
  // -----------------------------------------

  const getDate = (item) => {
    const dateValue =
      item.recorded_at ||
      item.timestamp ||
      item.created_at;

    if (!dateValue) return "Not available";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleString();
  };

  // -----------------------------------------
  // Get status
  // -----------------------------------------

  const getStatus = (item) => {
    if (item.status) return item.status;

    if (item.error) return "Failed";

    return "Completed";
  };

  const completedCount = history.filter(
    (item) => getStatus(item).toLowerCase() === "completed"
  ).length;

  const failedCount = history.filter(
    (item) => getStatus(item).toLowerCase() === "failed"
  ).length;

  const fileMigrationCount = history.filter(
    (item) => getMigrationType(item) === "File Migration"
  ).length;

  const databaseMigrationCount =
    history.length - fileMigrationCount;

  const totalRecords = history.reduce(
    (total, item) =>
      total + Number(item.total_extracted || 0),
    0
  );

  return (
    <div className="tool-page">

      {/* Header */}

      <div className="tool-header">

        <div>
          <span className="page-label">
            PIPELINE ACTIVITY
          </span>

          <h2>Migration History</h2>

          <p>
            Review all previous database and file migration
            executions.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            className="clear-history-button"
            onClick={clearHistory}
          >
            🗑 Clear History
          </button>
        )}

      </div>

      {/* Empty state */}

      {history.length === 0 ? (

        <div className="empty-result">

          <div>🕘</div>

          <h3>No Migration History</h3>

          <p>
            Complete a database or file migration to
            create your first history record.
          </p>

        </div>

      ) : (

        <div className="history-card">

          {/* Summary */}

          <div className="history-summary">

            <div>
              <span>Total Executions</span>
              <strong>{history.length}</strong>
            </div>

            <div>
              <span>Total Records Processed</span>
              <strong>{totalRecords}</strong>
            </div>

            <div>
              <span>Database Migrations</span>
              <strong>{databaseMigrationCount}</strong>
            </div>

            <div>
              <span>File Migrations</span>
              <strong>{fileMigrationCount}</strong>
            </div>

            <div>
              <span>Completed</span>
              <strong>{completedCount}</strong>
            </div>

            <div>
              <span>Failed</span>
              <strong>{failedCount}</strong>
            </div>

          </div>

          {/* History Table */}

          <div className="table-container">

            <table className="history-table">

              <thead>
                <tr>
                  <th>#</th>
                  <th>Date & Time</th>
                  <th>Migration Type</th>
                  <th>Pipeline</th>
                  <th>Source</th>
                  <th>Total</th>
                  <th>Valid / Transferred</th>
                  <th>Invalid / Failed</th>
                  <th>Destinations</th>
                  <th>Loaded</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>

                {[...history]
                  .reverse()
                  .map((item, index) => {

                    const destinationSummary =
                      getDestinationSummary(item);

                    const destinationNames =
                      Object.keys(destinationSummary);

                    const isFile =
                      getMigrationType(item) === "File Migration";

                    const status = getStatus(item);

                    const isCompleted =
                      status.toLowerCase() === "completed";

                    return (
                      <tr key={`${item.pipeline || "migration"}-${index}`}>

                        <td className="row-number">
                          {history.length - index}
                        </td>

                        <td>
                          {getDate(item)}
                        </td>

                        <td>
                          <span className="source-tag">
                            {isFile ? "📁 File" : "🗄 Database"}
                          </span>
                        </td>

                        <td>
                          <strong>
                            {item.pipeline || "Migration"}
                          </strong>
                        </td>

                        <td>
                          <span className="source-tag">
                            {getSource(item)}
                          </span>
                        </td>

                        <td>
                          {item.total_extracted ?? 0}
                        </td>

                        <td className="valid-text">
                          {isFile
                            ? item.valid_records ?? item.total_transferred ?? 0
                            : item.valid_records ?? 0}
                        </td>

                        <td className="invalid-text">
                          {isFile
                            ? item.invalid_records ?? item.total_failed ?? 0
                            : item.invalid_records ?? 0}
                        </td>

                        <td>
                          {isFile
                            ? getDatabaseName(item.destination_type)
                            : destinationNames.length > 0
                              ? destinationNames
                                  .map(getDatabaseName)
                                  .join(", ")
                              : "N/A"}
                        </td>

                        <td>
                          {isFile
                            ? item.file_details?.metadata_saved ?? 0
                            : getDestinationTotal(item)}
                        </td>

                        <td>
                          <span
                            className="history-status"
                            style={{
                              color: isCompleted
                                ? "#16a34a"
                                : "#dc2626",
                            }}
                          >
                            {isCompleted
                              ? "✓ Completed"
                              : `✕ ${status}`}
                          </span>
                        </td>

                      </tr>
                    );
                  })}

              </tbody>

            </table>

          </div>

        </div>

      )}

    </div>
  );
}

export default History;
