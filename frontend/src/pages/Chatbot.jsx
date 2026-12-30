
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const BASE_URL = import.meta.env.VITE_API_URL;

function Chatbot() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I am the LeafData-Ext AI Assistant. Ask me about data migration or describe your migration requirements. I can generate a pipeline configuration preview for you."
    }
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pendingConfig, setPendingConfig] = useState(null);

  // ------------------------------------------------
  // Helper functions
  // ------------------------------------------------

  const isPipelineRequest = (message) => {
    const text = message.toLowerCase();

    const keywords = [
      "migrate",
      "migration",
      "configure pipeline",
      "create pipeline",
      "setup pipeline",
      "set up pipeline",
      "pipeline configuration",
      "route records",
      "send records",
      "store records",
      "export records"
    ];

    return keywords.some((keyword) => text.includes(keyword));
  };

  const formatDatabaseName = (type) => {
    if (!type) return "Not specified";

    const names = {
      mysql: "MySQL",
      postgresql: "PostgreSQL",
      mariadb: "MariaDB",
      sqlite: "SQLite",
      mongodb: "MongoDB",
      csv: "CSV"
    };

    return names[type.toLowerCase()] || type;
  };

  const getDestinationName = (type, database, table, collection) => {
    const destinationType = formatDatabaseName(type);

    if (type?.toLowerCase() === "csv") {
      return "CSV output";
    }

    const location = collection || table;

    if (database && location) {
      return `${database}.${location}`;
    }

    if (database) {
      return database;
    }

    return location || destinationType;
  };

  // ------------------------------------------------
  // Send message
  // ------------------------------------------------

  const handleSend = async () => {
    const userInput = input.trim();

    if (!userInput || loading || confirming) return;

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        text: userInput
      }
    ]);

    setInput("");
    setLoading(true);

    // A new request replaces an older unconfirmed preview.
    setPendingConfig(null);

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        throw new Error("Please log in before using the chatbot.");
      }

      const isConfigRequest = isPipelineRequest(userInput);

      const endpoint = isConfigRequest
        ? `${BASE_URL}/chatbot/configure-preview`
        : `${BASE_URL}/chatbot`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: userInput
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to process your request."
        );
      }

      // --------------------------------------------
      // Handle pipeline preview
      // --------------------------------------------

      if (isConfigRequest) {
        if (data.ready && data.configuration) {
          setPendingConfig(data.configuration);

          setMessages((previous) => [
            ...previous,
            {
              role: "assistant",
              text:
                "I've understood your migration requirements and prepared a configuration preview. Please review the details below before confirming."
            }
          ]);
        } else {
          const missing = (data.missing_fields || [])
            .map((field) => `- ${field.replaceAll("_", " ")}`)
            .join("\n");

          setMessages((previous) => [
            ...previous,
            {
              role: "assistant",
              text:
                "Some required migration details are missing or invalid.\n\n" +
                "Please provide the following information:\n\n" +
                (missing || "- Please provide valid migration details.")
            }
          ]);
        }
      } else {
        // ------------------------------------------
        // Handle normal AI conversation
        // ------------------------------------------

        if (!data.reply || !data.reply.trim()) {
          throw new Error("The AI returned an empty response.");
        }

        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: data.reply
          }
        ]);
      }
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: `Sorry, something went wrong: ${error.message}`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------------------------
  // Confirm pipeline configuration
  // ------------------------------------------------

  const handleConfirm = async () => {
    if (!pendingConfig || confirming) return;

    setConfirming(true);

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        throw new Error("Please log in before configuring the pipeline.");
      }

      const response = await fetch(
        `${BASE_URL}/pipeline/configure`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(pendingConfig)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const detail = data.detail;

        const errorMessage =
          typeof detail === "string"
            ? detail
            : detail?.message ||
              JSON.stringify(detail || "Configuration failed.");

        throw new Error(errorMessage);
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text:
            "### Configuration created successfully!\n\n" +
            "Your pipeline configuration has been validated and saved to `configs/pipeline_config.json`.\n\n" +
            "**Next step:** Open the Run Pipeline page and click Run Pipeline when you are ready.\n\n" +
            "The configuration is saved, but the migration has NOT been executed yet."
        }
      ]);

      setPendingConfig(null);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: `Configuration failed: ${error.message}`
        }
      ]);
    } finally {
      setConfirming(false);
    }
  };

  // ------------------------------------------------
  // Cancel preview
  // ------------------------------------------------

  const handleCancel = () => {
    setPendingConfig(null);

    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        text:
          "Pipeline configuration preview cancelled. No configuration was saved and no migration was executed."
      }
    ]);
  };

  // ------------------------------------------------
  // UI
  // ------------------------------------------------

  return (
    <div className="tool-page chatbot-page">

      <div className="tool-header">
        <div>
          <span className="page-label">
            AI ASSISTANT
          </span>

          <h2>LeafData-Ext Chatbot</h2>

          <p>
            Configure your data migration pipeline
            using natural language.
          </p>
        </div>

        <div className="tool-header-icon">
          🤖
        </div>
      </div>

      <div className="chat-container">

        <div className="chat-messages">

          {messages.map((message, index) => (
            <div
              key={index}
              className={`chat-message ${message.role}`}
            >
              <strong>
                {message.role === "user"
                  ? "You"
                  : "AI Assistant"}
              </strong>

              <div className="chat-markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {message.text}
                </ReactMarkdown>
              </div>
            </div>
          ))}

          {/* Dynamic Configuration Preview */}

          {pendingConfig && (
            <div className="pipeline-preview">

              <div className="preview-heading">
                <span>⚙️</span>
                <h3>Pipeline Configuration Preview</h3>
              </div>

              <p className="preview-description">
                Review the extracted migration requirements
                before saving your configuration.
              </p>

              {/* Source Database */}

              <h4>Source Database</h4>

              <div className="preview-grid">

                <div className="preview-field">
                  <span>Database Type</span>
                  <strong>
                    {formatDatabaseName(pendingConfig.source_type)}
                  </strong>
                </div>

                <div className="preview-field">
                  <span>Database Name</span>
                  <strong>
                    {pendingConfig.database || "Not specified"}
                  </strong>
                </div>

                <div className="preview-field">
                  <span>Source Table / Collection</span>
                  <strong>
                    {pendingConfig.source_collection ||
                      pendingConfig.table ||
                      "Not specified"}
                  </strong>
                </div>

                <div className="preview-field">
                  <span>Key Field</span>
                  <strong>
                    {pendingConfig.key_field || "Not specified"}
                  </strong>
                </div>

                <div className="preview-field">
                  <span>Condition Field</span>
                  <strong>
                    {pendingConfig.condition_field || "Not specified"}
                  </strong>
                </div>

              </div>

              {/* Routing Condition */}

              <h4>Routing Condition</h4>

              <div className="condition-preview">
                {pendingConfig.condition_field}{" "}
                {pendingConfig.operator}{" "}
                {pendingConfig.condition_value}
              </div>

              {/* Destination Routing */}

              <h4>Destination Routing</h4>

              <div className="destination-preview">

                {/* TRUE BRANCH */}

                <div className="destination-card mongodb">
                  <span>TRUE BRANCH</span>

                  <div className="destination-details">

                    <div className="destination-detail">
                      <small>Branch Name</small>
                      <strong>{pendingConfig.true_path || "Not specified"}</strong>
                    </div>

                    <div className="destination-detail">
                      <small>Destination Type</small>
                      <strong>
                        {formatDatabaseName(pendingConfig.true_destination_type)}
                      </strong>
                    </div>

                    {pendingConfig.true_destination_type !== "csv" && (
                      <div className="destination-detail">
                        <small>Database Name</small>
                        <strong>
                          {pendingConfig.true_destination_database || "Not specified"}
                        </strong>
                      </div>
                    )}

                    <div className="destination-detail">
                      <small>
                        {pendingConfig.true_destination_type === "mongodb"
                          ? "Collection Name"
                          : pendingConfig.true_destination_type === "csv"
                            ? "Output Path"
                            : "Table Name"}
                      </small>

                      <strong>
                        {pendingConfig.true_destination_type === "mongodb"
                          ? pendingConfig.true_destination_collection || "Not specified"
                          : pendingConfig.true_destination_type === "csv"
                            ? pendingConfig.true_path || "Not specified"
                            : pendingConfig.true_destination_table || "Not specified"}
                      </strong>
                    </div>

                  </div>
                </div>

                {/* FALSE BRANCH */}

                <div className="destination-card csv">
                  <span>FALSE BRANCH</span>

                  <div className="destination-details">

                    <div className="destination-detail">
                      <small>Branch Name</small>
                      <strong>{pendingConfig.false_path || "Not specified"}</strong>
                    </div>

                    <div className="destination-detail">
                      <small>Destination Type</small>
                      <strong>
                        {formatDatabaseName(pendingConfig.false_destination_type)}
                      </strong>
                    </div>

                    {pendingConfig.false_destination_type !== "csv" && (
                      <div className="destination-detail">
                        <small>Database Name</small>
                        <strong>
                          {pendingConfig.false_destination_database || "Not specified"}
                        </strong>
                      </div>
                    )}

                    <div className="destination-detail">
                      <small>
                        {pendingConfig.false_destination_type === "mongodb"
                          ? "Collection Name"
                          : pendingConfig.false_destination_type === "csv"
                            ? "Output Path"
                            : "Table Name"}
                      </small>

                      <strong>
                        {pendingConfig.false_destination_type === "mongodb"
                          ? pendingConfig.false_destination_collection || "Not specified"
                          : pendingConfig.false_destination_type === "csv"
                            ? pendingConfig.false_path || "Not specified"
                            : pendingConfig.false_destination_table || "Not specified"}
                      </strong>
                    </div>

                  </div>
                </div>

              </div>


              {/* Warning */}

              <div className="preview-warning">
                Please verify all the details carefully.
                Confirming will save the configuration but
                will NOT execute the migration.
              </div>

              {/* Actions */}

              <div className="preview-actions">

                <button
                  className="confirm-config-btn"
                  onClick={handleConfirm}
                  disabled={confirming}
                >
                  {confirming
                    ? "Saving Configuration..."
                    : "✓ Confirm Configuration"}
                </button>

                <button
                  className="cancel-config-btn"
                  onClick={handleCancel}
                  disabled={confirming}
                >
                  Cancel
                </button>

              </div>

            </div>
          )}

          {loading && (
            <div className="chat-message assistant">
              <strong>AI Assistant</strong>
              <p>Thinking... Please wait.</p>
            </div>
          )}

        </div>

        {/* Chat Input */}

        <form
          className="chat-input-area"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >

          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Describe your migration requirements..."
            disabled={loading || confirming}
          />

          <button
            type="submit"
            disabled={!input.trim() || loading || confirming}
          >
            {loading ? "Sending..." : "Send"}
          </button>

        </form>

      </div>

    </div>
  );
}

export default Chatbot;
