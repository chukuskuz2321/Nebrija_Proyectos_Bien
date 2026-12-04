fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(
            tauri_build::AppManifest::new().commands(&[
                "start_desktop_browser_login",
                "cancel_desktop_browser_login",
                "send_desktop_notification",
                "open_widget_window",
                "close_widget_window",
                "set_widget_pinned",
                "resize_widget_window",
                "focus_main_window",
                "is_autostart_enabled",
                "set_autostart_enabled",
            ]),
        ),
    )
    .expect("failed to run tauri-build");
}
