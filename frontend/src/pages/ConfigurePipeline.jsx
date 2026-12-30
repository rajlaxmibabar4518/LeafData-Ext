
import { useMemo, useState } from "react";
import axios from "axios";

const DATABASES = [
  "mysql",
  "postgresql",
  "mongodb",
  "mariadb",
  "sqlite",
];

const DESTINATIONS = [...DATABASES, "csv"];

const initialData = {
  database: "leafdata_test",
  table: "restaurants",
  key_field: "restaurant_id",
  condition_field: "rating",
  operator: ">=",
  condition_value: 4,
  true_path: "high_rated",
  false_path: "other_rated",

  source_type: "mysql",
  source_collection: "restaurants",
  source_connection: {},

  true_destination_type: "mongodb",
  false_destination_type: "csv",

  true_destination_database: "leafdata",
  false_destination_database: "",
  true_destination_table: "top_restaurants",
  false_destination_table: "other_restaurants",

  true_destination_collection: "top_restaurants",
  false_destination_collection: "",

  true_destination_connection: {},
  false_destination_connection: {},
};

const databaseLabels = {
  mysql: "MySQL",
  postgresql: "PostgreSQL",
  mongodb: "MongoDB",
  mariadb: "MariaDB",
  sqlite: "SQLite",
  csv: "CSV",
};

function ConfigurePipeline() {
  const [formData, setFormData] = useState(initialData);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isSourceMongo = formData.source_type === "mongodb";
  const isSourceSqlite = formData.source_type === "sqlite";

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]:
        name === "condition_value"
          ? value
          : value,
    }));

    setMessage("");
    setError("");
  };

  const handleSourceTypeChange = (event) => {
    const type = event.target.value;

    setFormData((previous) => ({
      ...previous,
      source_type: type,
      source_collection:
        type === "mongodb" ? previous.source_collection : previous.table,
    }));

    setMessage("");
    setError("");
  };

  const handleDestinationTypeChange = (branch, type) => {
    const prefix = branch === "true" ? "true" : "false";

    setFormData((previous) => ({
      ...previous,
      [`${prefix}_destination_type`]: type,
      [`${prefix}_destination_collection`]:
        type === "mongodb"
          ? previous[`${prefix}_destination_table`]
          : "",
      [`${prefix}_destination_database`]:
        type === "csv" ? "" : previous[`${prefix}_destination_database`],
    }));

    setMessage("");
    setError("");
  };

  const handleReset = () => {
    setFormData(initialData);
    setMessage("");
    setError("");
  };

  const validateForm = () => {
    if (!formData.database.trim()) {
      return "Enter the source database or SQLite file name.";
    }

    if (!formData.table.trim()) {
      return "Enter the source table or collection name.";
    }

    if (!formData.key_field.trim()) {
      return "Enter the key field.";
    }

    if (!formData.condition_field.trim()) {
      return "Enter the condition field.";
    }

    for (const branch of ["true", "false"]) {
      const type = formData[`${branch}_destination_type`];

      if (type !== "csv") {
        if (!formData[`${branch}_destination_database`].trim()) {
          return `Enter the ${branch} destination database.`;
        }

        if (!formData[`${branch}_destination_table`].trim()) {
          return `Enter the ${branch} destination table or collection.`;
        }
      }
    }

    return "";
  };

  const buildPayload = () => {
    const payload = {
      database: formData.database.trim(),
      table: formData.table.trim(),
      key_field: formData.key_field.trim(),
      condition_field: formData.condition_field.trim(),
      operator: formData.operator,
      condition_value: Number(formData.condition_value),
      true_path: formData.true_path.trim(),
      false_path: formData.false_path.trim(),

      source_type: formData.source_type,
      source_collection: isSourceMongo
        ? formData.source_collection.trim() || formData.table.trim()
        : formData.table.trim(),

      source_connection: formData.source_connection,

      true_destination_type: formData.true_destination_type,
      false_destination_type: formData.false_destination_type,

      true_destination_database:
        formData.true_destination_database.trim(),

      false_destination_database:
        formData.false_destination_database.trim(),

      true_destination_table:
        formData.true_destination_table.trim(),

      false_destination_table:
        formData.false_destination_table.trim(),

      true_destination_collection:
        formData.true_destination_type === "mongodb"
          ? formData.true_destination_collection.trim() ||
            formData.true_destination_table.trim()
          : "",

      false_destination_collection:
        formData.false_destination_type === "mongodb"
          ? formData.false_destination_collection.trim() ||
            formData.false_destination_table.trim()
          : "",

      true_destination_connection:
        formData.true_destination_connection,

      false_destination_connection:
        formData.false_destination_connection,

      pipeline_name: `${formData.source_type}_to_${formData.true_destination_type}_pipeline`,
    };

    return payload;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Please log in before configuring the pipeline.");
        return;
      }

      const payload = buildPayload();

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/pipeline/configure`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      setMessage(
        response.data.message ||
        "Pipeline configuration created successfully."
      );
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : detail
            ? JSON.stringify(detail, null, 2)
            : "Could not connect to the backend."
      );
    } finally {
      setLoading(false);
    }
  };

  const renderDestination = (branch) => {
    const prefix = branch === "true" ? "true" : "false";
    const type = formData[`${prefix}_destination_type`];
    const isCsv = type === "csv";

    return (
      <div className="destination-config">
        <div className="input-group">
          <label>
            {branch === "true" ? "True Destination Type" : "False Destination Type"}
          </label>

          <select
            value={type}
            onChange={(event) =>
              handleDestinationTypeChange(branch, event.target.value)
            }
          >
            {DESTINATIONS.map((db) => (
              <option key={db} value={db}>
                {databaseLabels[db]}
              </option>
            ))}
          </select>
        </div>

        {!isCsv && (
          <>
            <div className="input-group">
              <label>Destination Database</label>

              <input
                name={`${prefix}_destination_database`}
                value={formData[`${prefix}_destination_database`]}
                onChange={handleChange}
                placeholder={
                  type === "sqlite"
                    ? "destination.db"
                    : "Database name"
                }
              />
            </div>

            <div className="input-group">
              <label>
                {type === "mongodb"
                  ? "Destination Collection"
                  : "Destination Table"}
              </label>

              <input
                name={`${prefix}_destination_table`}
                value={formData[`${prefix}_destination_table`]}
                onChange={(event) => {
                  handleChange(event);

                  if (type === "mongodb") {
                    setFormData((previous) => ({
                      ...previous,
                      [`${prefix}_destination_table`]: event.target.value,
                      [`${prefix}_destination_collection`]: event.target.value,
                    }));
                  }
                }}
                placeholder="Destination table or collection"
              />
            </div>
          </>
        )}

        {isCsv && (
          <div className="input-group">
            <label>CSV Output Path</label>

            <input
              name={`${prefix}_destination_table`}
              value={formData[`${prefix}_destination_table`]}
              onChange={handleChange}
              placeholder="other_records.csv"
            />
          </div>
        )}
      </div>
    );
  };

  const sourceLabel = databaseLabels[formData.source_type];

  const previewCondition = useMemo(
    () =>
      `${formData.condition_field} ${formData.operator} ${formData.condition_value}`,
    [formData.condition_field, formData.operator, formData.condition_value]
  );

  return (
    <div className="tool-page">
      <div className="tool-header">
        <div>
          <span className="page-label">PIPELINE SETUP</span>
          <h2>Configure Pipeline</h2>
          <p>
            Configure migration between MySQL, PostgreSQL, MongoDB,
            MariaDB and SQLite.
          </p>
        </div>

        <div className="tool-header-icon">⚙</div>
      </div>

      <div className="configure-layout">
        <form className="pipeline-form" onSubmit={handleSubmit}>
          <div className="form-section-title">
            <span>01</span>
            Source Configuration
          </div>

          <div className="form-grid">
            <div className="input-group">
              <label>Source Database Type</label>

              <select
                value={formData.source_type}
                onChange={handleSourceTypeChange}
              >
                {DATABASES.map((db) => (
                  <option key={db} value={db}>
                    {databaseLabels[db]}
                  </option>
                ))}
              </select>
            </div>

            <div className="input-group">
              <label>
                {isSourceSqlite ? "SQLite File Name" : "Database Name"}
              </label>

              <input
                name="database"
                value={formData.database}
                onChange={handleChange}
                placeholder={
                  isSourceSqlite ? "restaurants.db" : "Database name"
                }
              />
            </div>

            <div className="input-group">
              <label>
                {isSourceMongo ? "Source Collection" : "Source Table"}
              </label>

              <input
                name="table"
                value={formData.table}
                onChange={handleChange}
                placeholder="Source table or collection"
              />
            </div>

            <div className="input-group">
              <label>Key Field</label>

              <input
                name="key_field"
                value={formData.key_field}
                onChange={handleChange}
                placeholder="Primary key"
              />
            </div>

            <div className="input-group">
              <label>Condition Field</label>

              <input
                name="condition_field"
                value={formData.condition_field}
                onChange={handleChange}
                placeholder="Field to check"
              />
            </div>
          </div>

          <div className="form-section-title">
            <span>02</span>
            Routing Condition
          </div>

          <div className="condition-row">
            <div className="input-group">
              <label>Operator</label>

              <select
                name="operator"
                value={formData.operator}
                onChange={handleChange}
              >
                <option value=">">&gt;</option>
                <option value=">=">&gt;=</option>
                <option value="<">&lt;</option>
                <option value="<=">&lt;=</option>
                <option value="==">==</option>
                <option value="!=">!=</option>
                <option value="contains">contains</option>
              </select>
            </div>

            <div className="input-group">
              <label>Condition Value</label>

              <input
                type="number"
                step="any"
                name="condition_value"
                value={formData.condition_value}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-section-title">
            <span>03</span>
            Destination Configuration
          </div>

          <div className="destination-branches">
            <section>
              <h4>True Branch</h4>

              <div className="input-group">
                <label>True Path Name</label>

                <input
                  name="true_path"
                  value={formData.true_path}
                  onChange={handleChange}
                  placeholder="high_rated"
                />
              </div>

              {renderDestination("true")}
            </section>

            <section>
              <h4>False Branch</h4>

              <div className="input-group">
                <label>False Path Name</label>

                <input
                  name="false_path"
                  value={formData.false_path}
                  onChange={handleChange}
                  placeholder="other_rated"
                />
              </div>

              {renderDestination("false")}
            </section>
          </div>

          {message && (
            <div className="success-message">
              <span>✓</span>
              {message}
            </div>
          )}

          {error && (
            <div className="error-message">
              <span>!</span>
              <pre style={{ whiteSpace: "pre-wrap", margin: 0 }}>
                {error}
              </pre>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={handleReset}
              disabled={loading}
            >
              Reset
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={loading}
            >
              {loading ? "Configuring..." : "✓ Configure Pipeline"}
            </button>
          </div>
        </form>

        <div className="pipeline-preview">
          <div className="preview-title">
            <span>LIVE PREVIEW</span>
            <div className="live-dot"></div>
          </div>

          <h3>Multi-Database ETL Flow</h3>
          <p className="preview-description">
            A common ETL process works with every supported source and destination.
          </p>

          <div className="architecture-section">
            <div className="architecture-heading">
              <span className="architecture-number">01</span>
              <strong>Source Databases</strong>
            </div>
            <div className="database-chip-grid">
              {DATABASES.map((db) => (
                <div
                  key={db}
                  className={`database-chip ${
                    formData.source_type === db ? "selected" : ""
                  }`}
                >
                  <span className="database-chip-icon">▤</span>
                  <span>{databaseLabels[db]}</span>
                  {formData.source_type === db && (
                    <small className="selected-label">SELECTED SOURCE</small>
                  )}
                </div>
              ))}
            </div>
            <div className="selected-source-summary">
              <span>Current Source</span>
              <strong>{sourceLabel}</strong>
              <small>
                {formData.database || "Database / file name"} ·{" "}
                {formData.table || "Table / collection"}
              </small>
            </div>
          </div>

          <div className="architecture-connector">↓</div>

          <div className="etl-section">
            <div className="architecture-heading">
              <span className="architecture-number">02</span>
              <strong>Common ETL Pipeline</strong>
            </div>
            <div className="etl-step">
              <span className="etl-step-icon">↓</span>
              <div>
                <strong>Extract</strong>
                <small>Read records from the selected source</small>
              </div>
            </div>
            <div className="etl-step">
              <span className="etl-step-icon">⚙</span>
              <div>
                <strong>Transform</strong>
                <small>Apply configured data transformations</small>
              </div>
            </div>
            <div className="etl-step">
              <span className="etl-step-icon">✓</span>
              <div>
                <strong>Validate</strong>
                <small>Check records and separate invalid data</small>
              </div>
            </div>
            <div className="etl-step">
              <span className="etl-step-icon">⑂</span>
              <div>
                <strong>Conditional Routing</strong>
                <small>Route records using the configured condition</small>
                <code>{previewCondition}</code>
              </div>
            </div>
          </div>

          <div className="architecture-connector">↓</div>

          <div className="architecture-section destination-preview-section">
            <div className="architecture-heading">
              <span className="architecture-number">03</span>
              <strong>Destination Databases</strong>
            </div>
            <div className="database-chip-grid destination-database-grid">
              {DESTINATIONS.map((db) => {
                const isSelected =
                  formData.true_destination_type === db ||
                  formData.false_destination_type === db;
                return (
                  <div
                    key={db}
                    className={`database-chip ${isSelected ? "selected-destination" : ""}`}
                  >
                    <span className="database-chip-icon">
                      {db === "csv" ? "▧" : "▤"}
                    </span>
                    <span>{databaseLabels[db]}</span>
                    {isSelected && (
                      <small className="selected-label">IN USE</small>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flow-destinations updated-flow-destinations">
              <div className="flow-box true-destination-box">
                <span>✓</span>
                <small className="branch-label">TRUE BRANCH · {formData.true_path || "true"}</small>
                <strong>{databaseLabels[formData.true_destination_type]}</strong>
                <small>
                  {formData.true_destination_type === "csv"
                    ? formData.true_destination_table || "CSV output path"
                    : formData.true_destination_database || "Database name"}
                </small>
                <small>
                  {formData.true_destination_type === "mongodb"
                    ? formData.true_destination_collection || formData.true_destination_table || "Collection"
                    : formData.true_destination_type === "csv"
                      ? "CSV file"
                      : formData.true_destination_table || "Table name"}
                </small>
              </div>

              <div className="flow-box false-destination-box">
                <span>✓</span>
                <small className="branch-label">FALSE BRANCH · {formData.false_path || "false"}</small>
                <strong>{databaseLabels[formData.false_destination_type]}</strong>
                <small>
                  {formData.false_destination_type === "csv"
                    ? formData.false_destination_table || "CSV output path"
                    : formData.false_destination_database || "Database name"}
                </small>
                <small>
                  {formData.false_destination_type === "mongodb"
                    ? formData.false_destination_collection || formData.false_destination_table || "Collection"
                    : formData.false_destination_type === "csv"
                      ? "CSV file"
                      : formData.false_destination_table || "Table name"}
                </small>
              </div>
            </div>
          </div>

          <div className="preview-footer-note">
            <strong>Database-independent architecture</strong>
            <small>
              MySQL · PostgreSQL · MariaDB · SQLite · MongoDB · CSV
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ConfigurePipeline;
