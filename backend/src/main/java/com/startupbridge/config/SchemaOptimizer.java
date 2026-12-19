package com.startupbridge.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Creates database indexes for frequently queried columns, idempotently and
 * non-destructively. Existence is verified against INFORMATION_SCHEMA so no
 * user data is ever touched and startup is safe to re-run. FULLTEXT indexes
 * back the semantic-search text columns.
 */
@Component
public class SchemaOptimizer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaOptimizer.class);

    private final JdbcTemplate jdbc;

    public SchemaOptimizer(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    public void run(ApplicationArguments args) {
        repairLegacyForeignKeys();
        repairClientMessageIndex();

        List<Map<String, Object>> plans = List.of(
                // startups — hot filtering + ordering columns
                index("startups", "idx_startup_funding_stage", "funding_stage"),
                index("startups", "idx_startup_country", "country"),
                index("startups", "idx_startup_city", "city"),
                index("startups", "idx_startup_technology", "technology"),
                index("startups", "idx_startup_verification_status", "verification_status"),
                index("startups", "idx_startup_funding_required", "funding_required"),
                index("startups", "idx_startup_status_created", "status,created_at"),
                index("startups", "idx_startup_status_verification_created", "status,verification_status,created_at"),
                fulltext("startups", "ft_startup_text", "name,problem,solution,technology,competitive_advantage"),
                // investors / users
                index("users", "idx_user_role", "role"),
                index("users", "idx_user_verification_status", "verification_status"),
                index("users", "idx_user_account_status", "account_status"),
                fulltext("users", "ft_user_text", "name,bio,one_liner,investment_interests,investment_strategy,whatioffer"),
                // opportunities — already indexed on type/status/country/deadline
                index("opportunities", "idx_opportunity_industry", "industry"),
                index("opportunities", "idx_opportunity_stage", "stage"),
                // connections & activity
                index("investment_requests", "idx_req_status", "status"),
                index("follows", "idx_follow_user", "user_id"),
                index("notifications", "idx_notif_user", "user_id"),
                index("notifications", "idx_notif_user_category", "user_id,category"),
                index("messages", "idx_msg_room_created", "room_id,created_at"),
                fulltext("messages", "ft_msg_text", "message"),
                uniqueIndex("messages", "uq_msg_room_client", "room_id,client_message_id"),
                uniqueIndex("conversations", "uq_conversation_pair", "investor_id,founder_id"),
                index("message_reactions", "idx_msg_reaction_message", "message_id"),
                index("pinned_messages", "idx_pinned_msg_user", "user_id,created_at"),
                index("saved_messages", "idx_saved_msg_user", "user_id,created_at"),
                index("room_preferences", "idx_room_pref_user", "user_id"),
                index("user_blocks", "idx_user_block_blocked", "blocked_id"),
                index("message_attachments", "idx_msg_attach_room_file", "room_id,file_name"),
                index("messaging_events", "idx_messaging_event_user", "user_id,id"),
                index("messaging_events", "idx_messaging_event_created", "created_at"),
                index("ai_chat_messages", "idx_ai_chat_conv", "conversation_id,created_at"));

        // Read all installed indexes once. Keep the per-index safety checks for missing indexes.
        java.util.Set<String> installed = new java.util.HashSet<>(jdbc.queryForList(
            "select distinct concat(table_name,'.',index_name) from information_schema.statistics where table_schema=database()",String.class));
        for (Map<String, Object> p : plans) {
            if(installed.contains(p.get("table")+"."+p.get("name"))) continue;
            try {
                String kind = String.valueOf(p.get("kind"));
                if ("unique".equals(kind)) {
                    createUniqueIndex((String) p.get("table"), (String) p.get("name"), (String) p.get("columns"));
                } else {
                    createIndex((String) p.get("table"), (String) p.get("name"),
                            (String) p.get("columns"), Boolean.TRUE.equals(p.get("fulltext")));
                }
            } catch (Exception e) {
                log.warn("SchemaOptimizer: skipped index {} on {} — {}", p.get("name"), p.get("table"), safe(e));
            }
        }
    }

    private Map<String, Object> index(String table, String name, String cols) {
        return Map.of("table", table, "name", name, "columns", cols, "fulltext", false, "kind", "normal");
    }

    private Map<String, Object> fulltext(String table, String name, String cols) {
        return Map.of("table", table, "name", name, "columns", cols, "fulltext", true, "kind", "normal");
    }

    private Map<String, Object> uniqueIndex(String table, String name, String cols) {
        return Map.of("table", table, "name", name, "columns", cols, "fulltext", false, "kind", "unique");
    }

    private void createUniqueIndex(String table, String indexName, String cols) {
        String schema = jdbc.queryForObject("SELECT DATABASE()", String.class);
        String[] colArr = cols.split(",");
        if (!tableExists(schema, table)) return;
        if (indexExists(schema, table, indexName)) return;
        if (!allColumnsExist(schema, table, colArr)) return;
        String suffix = String.join(",", colArr);
        jdbc.execute("CREATE UNIQUE INDEX " + indexName + " ON " + table + " (" + suffix + ")");
        log.info("SchemaOptimizer: created unique index {} on {} ({})", indexName, table, suffix);
    }

    private void createIndex(String table, String indexName, String cols, boolean fulltext) {
        String schema = jdbc.queryForObject("SELECT DATABASE()", String.class);
        String[] colArr = cols.split(",");
        if (!tableExists(schema, table)) return;
        if (indexExists(schema, table, indexName)) return;
        if (!allColumnsExist(schema, table, colArr)) return;
        String suffix = String.join(",", colArr);
        String ddl = fulltext
                ? "ALTER TABLE " + table + " ADD FULLTEXT INDEX " + indexName + " (" + suffix + ") "
                : "CREATE INDEX " + indexName + " ON " + table + " (" + suffix + ")";
        jdbc.execute(ddl);
        log.info("SchemaOptimizer: created {} index {} on {} ({})", fulltext ? "FULLTEXT" : "", indexName, table, suffix);
    }

    private boolean tableExists(String schema, String table) {
        Long c = jdbc.queryForObject(
                "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?",
                Long.class, schema, table);
        return c != null && c >= 1;
    }

    private boolean indexExists(String schema, String table, String indexName) {
        Long c = jdbc.queryForObject(
                "SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND INDEX_NAME=?",
                Long.class, schema, table, indexName);
        return c != null && c >= 1;
    }

    private List<String> indexColumns(String schema, String table, String indexName) {
        return jdbc.queryForList(
                "SELECT COLUMN_NAME FROM information_schema.STATISTICS "
                        + "WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND INDEX_NAME=? ORDER BY SEQ_IN_INDEX",
                String.class, schema, table, indexName);
    }

    /**
     * Removes abandoned foreign keys that point at the retired deal_* tables.
     * Those constraints make reactions, pins, saves, preferences, and reports
     * impossible to insert on databases that were upgraded in place.
     */
    private void repairLegacyForeignKeys() {
        String schema = jdbc.queryForObject("SELECT DATABASE()", String.class);
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT TABLE_NAME, CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE "
                        + "WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IN ('deal_rooms','deal_messages')",
                schema);
        for (Map<String, Object> row : rows) {
            String table = String.valueOf(row.get("TABLE_NAME"));
            String constraint = String.valueOf(row.get("CONSTRAINT_NAME"));
            try {
                jdbc.execute("ALTER TABLE `" + quote(table) + "` DROP FOREIGN KEY `" + quote(constraint) + "`");
                log.info("SchemaOptimizer: dropped legacy foreign key {}.{}", table, constraint);
            } catch (Exception e) {
                log.warn("SchemaOptimizer: could not drop legacy foreign key {}.{} — {}", table, constraint, safe(e));
            }
        }
    }

    /**
     * The old idempotency index was global across all conversations. It is
     * replaced with a per-conversation unique index so two conversations can
     * legitimately reuse the same client-generated identifier.
     */
    private void repairClientMessageIndex() {
        String schema = jdbc.queryForObject("SELECT DATABASE()", String.class);
        if (!tableExists(schema, "messages")) {
            return;
        }
        List<String> oldColumns = indexColumns(schema, "messages", "uq_msg_client");
        if (oldColumns.size() == 1 && "client_message_id".equalsIgnoreCase(oldColumns.get(0))) {
            try {
                jdbc.execute("ALTER TABLE `messages` DROP INDEX `uq_msg_client`");
                log.info("SchemaOptimizer: dropped global client-message index uq_msg_client");
            } catch (Exception e) {
                log.warn("SchemaOptimizer: could not drop uq_msg_client — {}", safe(e));
            }
        }
    }

    private String quote(String identifier) {
        return identifier == null ? "" : identifier.replace("`", "``");
    }

    private boolean allColumnsExist(String schema, String table, String[] cols) {
        StringBuilder in = new StringBuilder("'");
        for (int i = 0; i < cols.length; i++) { if (i > 0) in.append("','"); in.append(cols[i].trim()); }
        in.append("'");
        Long found = jdbc.queryForObject(
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME IN (" + in + ")",
                Long.class, schema, table);
        return found != null && found >= cols.length;
    }

    private String safe(Exception e) {
        String msg = e.getMessage();
        return msg == null ? e.getClass().getSimpleName() : msg.replaceAll("\\s+", " ");
    }
}
