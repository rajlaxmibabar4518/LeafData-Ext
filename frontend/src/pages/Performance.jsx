
import { useEffect, useState } from "react";
import axios from "axios";

function Performance() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchPerformance = async () => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Please log in to view performance metrics.");
        return;
      }

      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/performance`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setHistory(response.data.performance_history || []);

    } catch (err) {
      if (err.response) {
        setError(
          typeof err.response.data.detail === "string"
            ? err.response.data.detail
            : "Unable to retrieve performance history."
        );
      } else {
        setError("Could not connect to the backend.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPerformance();
  }, []);

  const average = (key) => {
    if (history.length === 0) return 0;

    const total = history.reduce(
      (sum, item) => sum + Number(item[key] || 0),
      0
    );

    return total / history.length;
  };

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleString();
  };

  const formatNumber = (value, digits = 2) => {
    return Number(value || 0).toFixed(digits);
  };

  const maxExecutionTime = Math.max(
    ...history.map(item => Number(item.execution_time_seconds || 0)),
    0.01
  );

  const maxThroughput = Math.max(
    ...history.map(item => Number(item.throughput_records_per_second || 0)),
    1
  );

  if (loading) {
    return (
      <div className="performance-page">
        <h2>Performance Evaluation</h2>
        <p>Loading performance metrics...</p>
      </div>
    );
  }

  return (
    <div className="performance-page">

      {/* Header */}
      <div className="performance-header">
        <div>
          <span className="page-label">
            SYSTEM ANALYTICS
          </span>

          <h2>Performance Evaluation</h2>

          <p>
            Monitor pipeline execution efficiency,
            throughput and memory consumption.
          </p>
        </div>

        <button
          className="performance-refresh"
          onClick={fetchPerformance}
          disabled={loading}
        >
          ↻ Refresh Data
        </button>
      </div>

      {error && (
        <div className="error-message large">
          {error}
        </div>
      )}

      {!error && (
        <>

          {/* Summary Cards */}
          <div className="performance-summary">

            <div className="performance-card">
              <span>Total Executions</span>
              <strong>{history.length}</strong>
              <small>Recorded pipeline runs</small>
            </div>

            <div className="performance-card">
              <span>Average Execution Time</span>
              <strong>
                {formatNumber(
                  average("execution_time_seconds"),
                  4
                )} s
              </strong>
              <small>Time per execution</small>
            </div>

            <div className="performance-card">
              <span>Average Throughput</span>
              <strong>
                {formatNumber(
                  average("throughput_records_per_second")
                )}
              </strong>
              <small>Records per second</small>
            </div>

            <div className="performance-card">
              <span>Average Success Rate</span>
              <strong>
                {formatNumber(
                  average("success_rate_percentage")
                )}%
              </strong>
              <small>Valid records successfully loaded</small>
            </div>

          </div>

          {/* Charts */}
          <div className="performance-charts">

            <div className="performance-chart-card">
              <h3>Execution Time Comparison</h3>
              <p>Time taken by each pipeline execution.</p>

              {history.length === 0 ? (
                <p>No performance data available.</p>
              ) : (
                <div className="performance-bars">

                  {history.map((item) => {
                    const value = Number(
                      item.execution_time_seconds || 0
                    );

                    return (
                      <div
                        className="performance-bar-row"
                        key={item.performance_id}
                      >
                        <span>
                          Run #{item.performance_id}
                        </span>

                        <div className="performance-bar-track">
                          <div
                            className="performance-bar execution-bar"
                            style={{
                              width: `${Math.max(
                                (value / maxExecutionTime) * 100,
                                1
                              )}%`
                            }}
                          />
                        </div>

                        <strong>{formatNumber(value, 4)} s</strong>
                      </div>
                    );
                  })}

                </div>
              )}
            </div>

            <div className="performance-chart-card">
              <h3>Throughput Comparison</h3>
              <p>Records processed per second.</p>

              {history.length === 0 ? (
                <p>No performance data available.</p>
              ) : (
                <div className="performance-bars">

                  {history.map((item) => {
                    const value = Number(
                      item.throughput_records_per_second || 0
                    );

                    return (
                      <div
                        className="performance-bar-row"
                        key={item.performance_id}
                      >
                        <span>
                          Run #{item.performance_id}
                        </span>

                        <div className="performance-bar-track">
                          <div
                            className="performance-bar throughput-bar"
                            style={{
                              width: `${Math.max(
                                (value / maxThroughput) * 100,
                                1
                              )}%`
                            }}
                          />
                        </div>

                        <strong>{formatNumber(value)}</strong>
                      </div>
                    );
                  })}

                </div>
              )}
            </div>

          </div>

          {/* Memory Information */}
          <div className="performance-chart-card memory-section">
            <h3>Memory Usage</h3>
            <p>Memory consumption recorded during pipeline execution.</p>

            <div className="memory-grid">

              <div>
                <span>Average Memory Before</span>
                <strong>
                  {formatNumber(average("memory_before_mb"))} MB
                </strong>
              </div>

              <div>
                <span>Average Memory After</span>
                <strong>
                  {formatNumber(average("memory_after_mb"))} MB
                </strong>
              </div>

              <div>
                <span>Average Memory Change</span>
                <strong>
                  {formatNumber(average("memory_change_mb"))} MB
                </strong>
              </div>

            </div>
          </div>

          {/* Execution History */}
          <div className="performance-table-card">

            <div className="performance-table-header">
              <div>
                <h3>Execution History</h3>
                <p>Historical performance records from MySQL.</p>
              </div>
            </div>

            <div className="performance-table-wrapper">

              <table className="performance-table">

                <thead>
                  <tr>
                    <th>Run ID</th>
                    <th>Pipeline</th>
                    <th>Records</th>
                    <th>Execution Time</th>
                    <th>Throughput</th>
                    <th>Success Rate</th>
                    <th>Memory Change</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>

                  {history.length === 0 ? (
                    <tr>
                      <td colSpan="8">
                        No performance records found.
                      </td>
                    </tr>
                  ) : (
                    history.map((item) => (
                      <tr key={item.performance_id}>

                        <td>#{item.performance_id}</td>

                        <td>{item.pipeline_name}</td>

                        <td>{item.total_records}</td>

                        <td>
                          {formatNumber(
                            item.execution_time_seconds,
                            4
                          )} s
                        </td>

                        <td>
                          {formatNumber(
                            item.throughput_records_per_second
                          )} records/s
                        </td>

                        <td>
                          <span className="performance-success">
                            {formatNumber(
                              item.success_rate_percentage
                            )}%
                          </span>
                        </td>

                        <td>
                          {formatNumber(
                            item.memory_change_mb
                          )} MB
                        </td>

                        <td>{formatDate(item.execution_date)}</td>

                      </tr>
                    ))
                  )}

                </tbody>

              </table>

            </div>

          </div>

        </>
      )}

    </div>
  );
}

export default Performance;
