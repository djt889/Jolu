//! 一键签到（模块 B2）命令薄壳。

use tauri::WebviewWindow;

use crate::daily_checkin::{self, Overview, Update};

#[tauri::command]
pub(crate) async fn daily_checkin_overview(
    app: tauri::AppHandle,
    window: WebviewWindow,
) -> Result<Overview, String> {
    daily_checkin::daily_checkin_overview(app, window).await
}

#[tauri::command]
pub(crate) async fn daily_checkin_status(
    app: tauri::AppHandle,
    window: WebviewWindow,
    id: String,
) -> Result<Update, String> {
    daily_checkin::daily_checkin_status(app, window, id).await
}

#[tauri::command]
pub(crate) async fn daily_checkin_claim(
    app: tauri::AppHandle,
    window: WebviewWindow,
    id: String,
    expected_account_key: String,
) -> Result<Update, String> {
    daily_checkin::daily_checkin_claim(app, window, id, expected_account_key).await
}

#[tauri::command]
pub(crate) async fn daily_checkin_set_account_auto(
    app: tauri::AppHandle,
    window: WebviewWindow,
    id: String,
    enabled: bool,
) -> Result<(), String> {
    daily_checkin::set_account_auto(app, window, id, enabled).await
}

#[tauri::command]
pub(crate) async fn daily_checkin_set_auto_enabled(
    app: tauri::AppHandle,
    enabled: bool,
) -> Result<bool, String> {
    use tauri::Manager;
    app.state::<crate::app::state::Cfg>()
        .0
        .try_update(|settings| {
            settings.auto_checkin_enabled = enabled;
        })
        .map_err(|error| format!("保存自动签到设置失败：{error}"))?;
    crate::events::settings_changed(&app);
    if enabled {
        let handle = app.clone();
        tauri::async_runtime::spawn(async move {
            daily_checkin::auto::run_patrol(&handle).await;
        });
    }
    Ok(enabled)
}
