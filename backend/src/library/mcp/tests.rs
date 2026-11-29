use std::collections::BTreeMap;
use std::path::PathBuf;

use rusqlite::Connection;

use super::*;

fn temp_dir(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "jolu-mcp-{tag}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

fn open_db(dir: &PathBuf) -> Connection {
    crate::db::open(&dir.join("jolu.db")).unwrap()
}

fn agent_paths(root: &PathBuf) -> impl Fn(&str) -> Option<PathBuf> {
    let base = root.clone();
    move |agent: &str| {
        Some(match agent {
            "claude-code" => base.join(".claude.json"),
            "codex" => base.join(".codex").join("config.toml"),
            "gemini" => base.join(".gemini").join("settings.json"),
            "opencode" => base.join(".config").join("opencode").join("opencode.json"),
            "zcode" => base.join(".zcode").join("cli").join("config.json"),
            "qoder" => base.join(".qoder").join("settings.json"),
            "qoder-cn" => base.join(".qoder-cn").join("settings.json"),
            "workbuddy" => base.join(".workbuddy").join("mcp.json"),
            _ => return None,
        })
    }
}

fn builtin_stub() -> Option<(String, Vec<String>)> {
    Some((r"C:\jolu\jolu.exe".into(), vec!["--mcp-search".into()]))
}

#[test]
fn all_eight_verified_agents_round_trip_stdio() {
    let dir = temp_dir("eight-agents");
    let conn = open_db(&dir);
    let paths = agent_paths(&dir);
    let backup = dir.join("backups");

    let input = McpServerInput {
        name: "playwright".into(),
        transport: McpTransport::Stdio,
        command: "npx".into(),
        args: vec!["-y".into(), "@playwright/mcp@latest".into()],
        cwd: String::new(),
        env: BTreeMap::new(),
        url: String::new(),
        headers: BTreeMap::new(),
        enabled: true,
        note: "浏览器自动化".into(),
        targets: MCP_AGENTS.iter().map(|s| s.to_string()).collect(),
        force_agents: Vec::new(),
    };

    let outcome = save_server_at(&conn, &paths, Some(&backup), &input, builtin_stub()).unwrap();
    assert_eq!(outcome.server.synced_count, 8, "8 家已验证 Agent 应全部同步成功：{:?}", outcome.outcomes);
    assert_eq!(outcome.server.attention_count, 0);

    // 停用应撤掉所有文件条目但保留 targets 勾选
    let paused = set_enabled_at(&conn, &paths, Some(&backup), "playwright", false, builtin_stub()).unwrap();
    assert!(!paused.server.server.enabled);
    assert_eq!(paused.server.synced_count, 0);
    assert!(paused.server.targets.iter().all(|t| t.selected && t.status == "disabled_preserved"));
    for agent in MCP_AGENTS {
        let p = paths(agent).unwrap();
        let text = std::fs::read_to_string(&p).unwrap_or_default();
        assert!(!text.contains("playwright"), "{agent} 停用后应移除条目：{text}");
    }

    // 写前备份应已生成
    assert!(backup.exists() && std::fs::read_dir(&backup).unwrap().next().is_some(), "修改已有文件前必须生成备份");

    // 重新启用自动恢复 8 家
    let resumed = set_enabled_at(&conn, &paths, Some(&backup), "playwright", true, builtin_stub()).unwrap();
    assert_eq!(resumed.server.synced_count, 8);
    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn remote_http_env_refs_map_correctly_and_block_zcode_and_plaintext() {
    let dir = temp_dir("remote-http");
    let conn = open_db(&dir);
    let paths = agent_paths(&dir);
    let backup = dir.join("backups");

    // 1. 明文密钥必须被拒绝保存
    let mut bad_headers = BTreeMap::new();
    bad_headers.insert("Authorization".into(), "Bearer sk-real-plaintext-secret-123456".into());
    let bad = McpServerInput {
        name: "context7".into(),
        transport: McpTransport::Http,
        command: String::new(),
        args: Vec::new(),
        cwd: String::new(),
        env: BTreeMap::new(),
        url: "https://mcp.context7.com/mcp".into(),
        headers: bad_headers,
        enabled: true,
        note: String::new(),
        targets: vec!["claude-code".into()],
        force_agents: Vec::new(),
    };
    let err = save_server_at(&conn, &paths, Some(&backup), &bad, builtin_stub()).unwrap_err();
    assert!(err.contains("明文"), "{err}");

    // 2. 使用 ${ENV_VAR} 引用：Claude Code 保留 ${VAR}、OpenCode 转 {env:VAR}、Codex 映射 bearer_token_env_var、Gemini 用 httpUrl、ZCode 拒绝下发
    let mut good_headers = BTreeMap::new();
    good_headers.insert("Authorization".into(), "Bearer ${CONTEXT7_API_KEY}".into());
    let good = McpServerInput {
        name: "context7".into(),
        transport: McpTransport::Http,
        command: String::new(),
        args: Vec::new(),
        cwd: String::new(),
        env: BTreeMap::new(),
        url: "https://mcp.context7.com/mcp".into(),
        headers: good_headers,
        enabled: true,
        note: "最新文档".into(),
        targets: vec![
            "claude-code".into(),
            "codex".into(),
            "opencode".into(),
            "gemini".into(),
            "zcode".into(),
        ],
        force_agents: Vec::new(),
    };

    let plan = preview_save_at(&conn, &paths, &good, builtin_stub()).unwrap();
    assert_eq!(plan.write_count, 4);
    assert!(plan.skipped.iter().any(|s| s.agent == "zcode" && s.action == "incompatible"));

    let res = save_server_at(&conn, &paths, Some(&backup), &good, builtin_stub()).unwrap();
    assert_eq!(res.server.synced_count, 4);
    let zcode_target = res.server.targets.iter().find(|t| t.agent == "zcode").unwrap();
    assert!(zcode_target.env_ref_blocked);
    assert_eq!(zcode_target.status, "incompatible");
    assert!(!paths("zcode").unwrap().exists(), "ZCode 含变量引用时不得创建或写入文件");

    let codex_text = std::fs::read_to_string(paths("codex").unwrap()).unwrap();
    assert!(codex_text.contains(r#"bearer_token_env_var = "CONTEXT7_API_KEY""#), "{codex_text}");
    let opencode_text = std::fs::read_to_string(paths("opencode").unwrap()).unwrap();
    assert!(opencode_text.contains("Bearer {env:CONTEXT7_API_KEY}"), "{opencode_text}");
    let gemini_text = std::fs::read_to_string(paths("gemini").unwrap()).unwrap();
    assert!(gemini_text.contains(r#""httpUrl": "https://mcp.context7.com/mcp""#), "{gemini_text}");

    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn user_modified_entry_is_protected_until_explicit_resolve() {
    let dir = temp_dir("hash-protect");
    let conn = open_db(&dir);
    let paths = agent_paths(&dir);
    let backup = dir.join("backups");

    let input = McpServerInput {
        name: "pg-ro".into(),
        transport: McpTransport::Stdio,
        command: "npx".into(),
        args: vec!["-y".into(), "pg-mcp".into()],
        cwd: String::new(),
        env: BTreeMap::new(),
        url: String::new(),
        headers: BTreeMap::new(),
        enabled: true,
        note: String::new(),
        targets: vec!["codex".into(), "claude-code".into()],
        force_agents: Vec::new(),
    };
    save_server_at(&conn, &paths, Some(&backup), &input, builtin_stub()).unwrap();

    // 模拟用户在 Codex 手动加了一个参数
    let codex_path = paths("codex").unwrap();
    let edited = std::fs::read_to_string(&codex_path)
        .unwrap()
        .replace("pg-mcp", "pg-mcp-custom");
    std::fs::write(&codex_path, &edited).unwrap();

    let ov = overview_at(&conn, &paths, &backup, builtin_stub()).unwrap();
    let pg = ov.servers.iter().find(|s| s.server.name == "pg-ro").unwrap();
    assert_eq!(pg.attention_count, 1);
    assert_eq!(
        pg.targets.iter().find(|t| t.agent == "codex").unwrap().status,
        "user_modified"
    );

    // 再次普通保存不得覆盖用户改动
    let mut updated = input.clone();
    updated.args = vec!["-y".into(), "pg-mcp@2".into()];
    save_server_at(&conn, &paths, Some(&backup), &updated, builtin_stub()).unwrap();
    assert!(std::fs::read_to_string(&codex_path).unwrap().contains("pg-mcp-custom"));

    // 显式选择「覆盖同步」才写入最新配置
    let forced = resolve_target_at(&conn, &paths, Some(&backup), "pg-ro", "codex", "overwrite", builtin_stub()).unwrap();
    assert_eq!(forced.server.attention_count, 0);
    assert!(std::fs::read_to_string(&codex_path).unwrap().contains("pg-mcp@2"));

    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn import_merges_identical_flags_conflicts_and_hides_plaintext_secrets() {
    let dir = temp_dir("import");
    let conn = open_db(&dir);
    let paths = agent_paths(&dir);

    std::fs::create_dir_all(paths("claude-code").unwrap().parent().unwrap()).unwrap();
    std::fs::create_dir_all(paths("codex").unwrap().parent().unwrap()).unwrap();
    std::fs::create_dir_all(paths("gemini").unwrap().parent().unwrap()).unwrap();

    std::fs::write(
        paths("claude-code").unwrap(),
        r#"{
          "mcpServers": {
            "context7": { "type": "http", "url": "https://mcp.context7.com/mcp", "headers": { "Authorization": "Bearer ${CONTEXT7_API_KEY}" } },
            "github": { "command": "npx", "args": ["-y", "gh-mcp"], "env": { "GITHUB_TOKEN": "ghp_supersecretvalue123456" } }
          }
        }"#,
    )
    .unwrap();
    std::fs::write(
        paths("codex").unwrap(),
        "[mcp_servers.context7]\nurl = \"https://mcp.context7.com/mcp\"\nbearer_token_env_var = \"CONTEXT7_API_KEY\"\n",
    )
    .unwrap();
    std::fs::write(
        paths("gemini").unwrap(),
        r#"{"mcpServers":{"github":{"command":"npx","args":["-y","gh-other"]}}}"#,
    )
    .unwrap();

    let preview = import::import_scan_at(&paths, &conn);
    let serialized = serde_json::to_string(&preview).unwrap();
    assert!(!serialized.contains("ghp_supersecretvalue123456"), "导入预览绝不可带出明文密钥");

    let c7 = preview.candidates.iter().find(|c| c.name == "context7").unwrap();
    assert_eq!(c7.status, "merged");
    assert_eq!(c7.sources.len(), 2);

    let gh_list: Vec<_> = preview.candidates.iter().filter(|c| c.name == "github").collect();
    assert_eq!(gh_list.len(), 2);
    assert!(gh_list.iter().all(|c| c.status == "conflict"));

    // 导入 context7 到库：不写 mcp_targets / mcp_applied，不改 Agent 文件
    let out = import::import_apply_at(
        &paths,
        &conn,
        &[McpImportChoice {
            candidate_id: c7.id.clone(),
            target_name: None,
            convert_secrets_to_env_refs: false,
        }],
    )
    .unwrap();
    assert_eq!(out.imported, vec!["context7"]);
    assert!(store::list_targets(&conn, "context7").is_empty(), "导入后默认仍归用户，勾选分发后才接管");

    // 含明文密钥且不转换时必须拒绝导入
    let gh_with_pt = gh_list.iter().find(|c| !c.plaintext_env_keys.is_empty()).unwrap();
    let refused = import::import_apply_at(
        &paths,
        &conn,
        &[McpImportChoice {
            candidate_id: gh_with_pt.id.clone(),
            target_name: Some("github-claude".into()),
            convert_secrets_to_env_refs: false,
        }],
    )
    .unwrap();
    assert!(refused.imported.is_empty());
    assert_eq!(refused.skipped.len(), 1);

    // 勾选「转为环境变量引用」并改名后可安全导入
    let converted = import::import_apply_at(
        &paths,
        &conn,
        &[McpImportChoice {
            candidate_id: gh_with_pt.id.clone(),
            target_name: Some("github-claude".into()),
            convert_secrets_to_env_refs: true,
        }],
    )
    .unwrap();
    assert_eq!(converted.imported, vec!["github-claude"]);
    let rec = store::get_server(&conn, "github-claude").unwrap().unwrap();
    assert_eq!(rec.env.get("GITHUB_TOKEN").map(String::as_str), Some("${GITHUB_TOKEN}"));

    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn legacy_library_applied_migrates_without_deleting_old_table() {
    let dir = temp_dir("migrate-legacy");
    let conn = open_db(&dir);
    let paths = agent_paths(&dir);
    let backup = dir.join("backups");

    // 模拟旧版已通过 library_install 装好的 jolu-search
    let claude = paths("claude-code").unwrap();
    let item = crate::library::search_item_with(std::path::Path::new(r"C:\jolu\jolu.exe"));
    crate::library::install_at(&claude, &conn, "claude-code", &item).unwrap();

    let ov = overview_at(&conn, &paths, &backup, builtin_stub()).unwrap();
    let js = ov.servers.iter().find(|s| s.server.name == "jolu-search").unwrap();
    assert!(js.builtin);
    assert_eq!(js.synced_count, 1);
    assert_eq!(
        js.targets.iter().find(|t| t.agent == "claude-code").unwrap().status,
        "synced"
    );
    // 旧表 library_applied 保留只读不删
    assert_eq!(crate::library::applied_names(&conn, "claude-code"), vec!["jolu-search"]);

    let _ = std::fs::remove_dir_all(dir);
}
