
import { useState } from "react";
import axios from "axios";

const DATABASE_LABELS = {
  mysql: "MySQL",
  postgresql: "PostgreSQL",
  mongodb: "MongoDB",
  mariadb: "MariaDB",
  sqlite: "SQLite",
  csv: "CSV",
};

function RunPipeline() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [approvalRequired, setApprovalRequired] = useState(false);

  const runPipeline = async (approveOverwrite = false) => {
    setResult(null);
    setError("");
    setLoading(true);
    setApprovalRequired(false);

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Please log in before running the pipeline.");
        return;
      }

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/pipeline/run`,
        {
          approve_overwrite: approveOverwrite,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = response.data;

      setResult(data);

      localStorage.setItem(
        "pipelineResult",
        JSON.stringify(data)
      );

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

      existingHistory.push({
        ...data,
        recorded_at: new Date().toISOString(),
      });

      localStorage.setItem(
        "pipelineHistory",
        JSON.stringify(existingHistory)
      );

    } catch (err) {
      if (err.response?.status === 409) {
        setApprovalRequired(true);
        setError("");
      } else if (err.response) {
        const detail = err.response.data?.detail;

        setError(
          typeof detail === "string"
            ? detail
            : detail
              ? JSON.stringify(detail, null, 2)
              : "Pipeline execution failed."
        );
      } else {
        setError("Could not connect to the backend.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Calculate records grouped by destination database.
  const getDestinationSummary = () => {
    if (!result?.loaded) return {};

    const summary = {};

    Object.entries(result.loaded).forEach(([branch, details]) => {
      const destination = (
        details.destination || "unknown"
      ).toLowerCase();

      if (!summary[destination]) {
        summary[destination] = 0;
      }

      summary[destination] += Number(details.count || 0);
    });

    return summary;
  };

  const getDestinationEntries = () => {
    if (!result?.loaded) return [];

    return Object.entries(result.loaded);
  };

  const getPerformance = (field) => {
    return result?.performance?.[field] ?? "N/A";
  };

  const destinationSummary = getDestinationSummary();

  const formatDatabaseName = (name) => {
    return DATABASE_LABELS[name] || name.toUpperCase();
  };

  return (
    <div className="tool-page">

      <div className="tool-header">
        <div>
          <span className="page-label">
            PIPELINE EXECUTION
          </span>

          <h2>Run Pipeline</h2>

          <p>
            Execute the configured migration pipeline
            and monitor database migration results.
          </p>
        </div>

        <div className="tool-header-icon run-icon">
          ▶
        </div>
      </div>

      <div className="run-container">

        {/* Run Pipeline Card */}

        <div className="run-card">

          <div className="run-status-icon">
            {loading ? "⟳" : "▶"}
          </div>

          <h3>
            {loading
              ? "Pipeline is running..."
              : "Ready to migrate your data"}
          </h3>

          <p>
            {loading
              ? "Extracting, validating, routing and loading records."
              : "Execute your configured migration pipeline."}
          </p>

          <button
            type="button"
            className="run-button"
            onClick={() => runPipeline(false)}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner light"></span>
                Running Pipeline...
              </>
            ) : (
              <>▶ Run Pipeline</>
            )}
          </button>

        </div>

        {/* Human Approval */}

        {approvalRequired && (
          <div
            className="approval-card"
            role="alertdialog"
            aria-labelledby="approval-title"
            aria-describedby="approval-description"
          >
            <div className="approval-icon">⚠</div>

            <h3 id="approval-title">
              Human Approval Required
            </h3>

            <p id="approval-description">
              Existing records were found in one or more
              destination databases. Replacing them may
              overwrite existing destination data.
            </p>

            <p>
              Do you want to approve this replacement?
            </p>

            <div className="approval-actions">

              <button
                type="button"
                className="approval-cancel"
                onClick={() => setApprovalRequired(false)}
                disabled={loading}
              >
                Cancel
              </button>

              <button
                type="button"
                className="approval-confirm"
                onClick={() => runPipeline(true)}
                disabled={loading}
              >
                {loading
                  ? "Processing..."
                  : "Approve Replacement"}
              </button>

            </div>
          </div>
        )}

        {/* Error */}

        {error && (
          <div className="error-message large">
            <span>!</span>

            <pre
              style={{
                whiteSpace: "pre-wrap",
                margin: 0,
              }}
            >
              {error}
            </pre>
          </div>
        )}

        {/* Migration Results */}

        {result && (
          <div className="run-result">

            <div className="result-success">

              <div className="success-circle">
                ✓
              </div>

              <div>
                <strong>
                  Pipeline completed successfully
                </strong>

                <p>
                  {result.pipeline}
                </p>
              </div>

              <span className="completed-badge">
                Completed
              </span>

            </div>

            {/* Main Statistics */}

            <h3 className="results-heading">
              Migration Summary
            </h3>

            <div className="quick-results">

              <div>
                <span>Total Extracted</span>
                <strong>{result.total_extracted ?? 0}</strong>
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
                <span>Invalid Loaded</span>
                <strong>{result.invalid_loaded ?? 0}</strong>
              </div>

            </div>

            {/* Branch Results */}

            <h3 className="results-heading">
              Branch-wise Results
            </h3>

            <div className="quick-results">

              {Object.entries(result.branches || {}).map(
                ([branch, count]) => (
                  <div key={branch}>
                    <span>{branch.replaceAll("_", " ")}</span>
                    <strong>{count}</strong>
                  </div>
                )
              )}

            </div>

            {/* Destination Results */}

            <h3 className="results-heading">
              Destination Database Results
            </h3>

            <div className="quick-results">

              {Object.entries(destinationSummary).map(
                ([database, count]) => (
                  <div key={database}>
                    <span>{formatDatabaseName(database)}</span>
                    <strong>{count}</strong>
                  </div>
                )
              )}

            </div>

            {/* Individual Branch Loading */}

            <h3 className="results-heading">
              Loaded Records by Destination
            </h3>

            <div className="destination-results">

              {getDestinationEntries().map(
                ([branch, details]) => (
                  <div
                    className="destination-result-card"
                    key={branch}
                  >
                    <div>
                      <strong>
                        {branch.replaceAll("_", " ")}
                      </strong>

                      <p>
                        Destination:{" "}
                        {formatDatabaseName(
                          details.destination || "unknown"
                        )}
                      </p>
                    </div>

                    <strong className="destination-count">
                      {details.count ?? 0} records
                    </strong>
                  </div>
                )
              )}

            </div>

            {/* Performance */}

            <h3 className="results-heading">
              Performance Metrics
            </h3>

            <div className="quick-results">

              <div>
                <span>Execution Time</span>
                <strong>
                  {typeof getPerformance("execution_time_seconds") === "number"
                    ? `${getPerformance("execution_time_seconds")} s`
                    : getPerformance("execution_time_seconds")}
                </strong>
              </div>

              <div>
                <span>Throughput</span>
                <strong>
                  {typeof getPerformance("throughput_records_per_second") === "number"
                    ? `${getPerformance("throughput_records_per_second")} rec/s`
                    : getPerformance("throughput_records_per_second")}
                </strong>
              </div>

              <div>
                <span>Success Rate</span>
                <strong>
                  {typeof getPerformance("success_rate_percentage") === "number"
                    ? `${getPerformance("success_rate_percentage")}%`
                    : getPerformance("success_rate_percentage")}
                </strong>
              </div>

              <div>
                <span>Memory Before</span>
                <strong>
                  {typeof getPerformance("memory_before_mb") === "number"
                    ? `${getPerformance("memory_before_mb")} MB`
                    : getPerformance("memory_before_mb")}
                </strong>
              </div>

              <div>
                <span>Memory After</span>
                <strong>
                  {typeof getPerformance("memory_after_mb") === "number"
                    ? `${getPerformance("memory_after_mb")} MB`
                    : getPerformance("memory_after_mb")}
                </strong>
              </div>

            </div>

          </div>
        )}

      </div>

    </div>
  );
}

export default RunPipeline;
