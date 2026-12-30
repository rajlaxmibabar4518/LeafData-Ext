import { useEffect, useState } from "react";

function Dashboard() {
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const savedResult =
      JSON.parse(
        localStorage.getItem("pipelineResult")
      ) || null;

    const savedHistory =
      JSON.parse(
        localStorage.getItem("pipelineHistory")
      ) || [];

    setResult(savedResult);
    setHistory(savedHistory);
  }, []);

  let mongodbCount = 0;
  let csvCount = 0;

  if (result && result.loaded) {
    Object.entries(result.loaded).forEach(
      ([, value]) => {
        if (value.destination === "mongodb") {
          mongodbCount += value.count;
        }

        if (value.destination === "csv") {
          csvCount += value.count;
        }
      }
    );
  }

  return (
    <div className="dashboard-page">

      {/* Page Header */}
      <div className="page-header">
        <div>
          <h2>Dashboard</h2>

          <p>
            Monitor and manage your data migration pipelines.
          </p>
        </div>
      </div>

      {!result ? (
        /* Empty State */
        <div className="empty-dashboard">
          <div className="empty-icon">📊</div>

          <h3>No Migration Yet</h3>

          <p>
            Configure and run a pipeline to see
            migration statistics here.
          </p>
        </div>
      ) : (
        <>
          {/* Main Statistics */}
          <div className="stats-grid">

            <div className="stat-card">
              <div className="stat-icon">🔄</div>

              <div>
                <h3>Total Migrations</h3>
                <p>{history.length}</p>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">📦</div>

              <div>
                <h3>Total Records</h3>
                <p>{result.total_extracted}</p>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">✓</div>

              <div>
                <h3>Valid Records</h3>
                <p>{result.valid_records}</p>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">⚠</div>

              <div>
                <h3>Invalid Records</h3>
                <p>{result.invalid_records}</p>
              </div>
            </div>

          </div>

          {/* Destination Statistics */}
          <h3 className="section-title">
            Migration Destinations
          </h3>

          <div className="destination-grid">

            <div className="destination-card">
              <div className="destination-icon">
                🍃
              </div>

              <div>
                <h3>MongoDB</h3>
                <p>
                  {mongodbCount} records migrated
                </p>
              </div>
            </div>

            <div className="destination-card">
              <div className="destination-icon">
                📄
              </div>

              <div>
                <h3>CSV</h3>
                <p>
                  {csvCount} records migrated
                </p>
              </div>
            </div>

          </div>

          {/* Latest Pipeline */}
          <div className="latest-pipeline">

            <div className="latest-header">
              <div>
                <h3>Latest Pipeline</h3>

                <p>
                  Most recent migration execution
                </p>
              </div>

              <span className="status-badge">
                Completed
              </span>
            </div>

            <div className="pipeline-info">

              <div>
                <span>Pipeline</span>
                <strong>{result.pipeline}</strong>
              </div>

              <div>
                <span>Source Table</span>
                <strong>{result.source_table}</strong>
              </div>

              <div>
                <span>Total Records</span>
                <strong>{result.total_extracted}</strong>
              </div>

              <div>
                <span>Invalid Records</span>
                <strong>{result.invalid_records}</strong>
              </div>

            </div>

          </div>
        </>
      )}

    </div>
  );
}

export default Dashboard;