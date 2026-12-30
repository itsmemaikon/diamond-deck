# Diamond Deck

[Português (Brasil)](README.md) · [English (US)](README.en-US.md) · [Releases and downloads](https://github.com/itsmemaikon/diamond-deck/releases)

Turn an Android tablet or phone into a customizable dashboard for Windows. Build screens in the PC editor and use the device as a performance monitor, media controller, calendar, shortcut panel, or Home Assistant dashboard. The native Android app renders the dashboard and receives data from the Windows agent over USB or, after setup, the local network.

![Diamond Deck editor in landscape preview with sample data](docs/imagens/editor-paisagem.png)

[Full Windows editor and Android app screenshot gallery](docs/capturas.md)

## Contents

- [Compatibility](#compatibility)
- [Installation and first dashboard](#installation-and-first-dashboard)
- [Editor and Android app](#editor-and-android-app)
- [Widgets and data sources](#widgets-and-data-sources)
- [Integration setup](#integration-setup)
- [Development and testing](#development-and-testing)
- [Documentation and support](#documentation-and-support)
- [Credits](#credits)

## Compatibility

| Component | Requirement |
| --- | --- |
| PC | Windows x64. The distribution includes the agent, system tray app, and metrics collector. |
| Tablet or phone | Android 4.0.3 or 4.0.4 (API 15) meets the APK minimum. Compatibility with later versions depends on the device. Recent versions may block installation because of the legacy target SDK. |
| Initial pairing | USB data cable, USB debugging, and Android Platform Tools on Windows. |
| Editor | A PC browser that can access `http://127.0.0.1:18769/`. |
| External services | Internet access from Windows and credentials when required by an integration. |

The Android dashboard runs without a browser. The Windows agent handles external service requests. A legacy tablet browser may be unable to open modern sites such as GitHub. The interface shown in these screenshots is in Brazilian Portuguese. The instructions retain the original menu labels so you can find them in the app.

## Installation and first dashboard

1. Download and run `DiamondDeck-<version>-Setup.exe` on Windows. [Diamond Deck releases](https://github.com/itsmemaikon/diamond-deck/releases)
2. Extract Android Platform Tools and add the folder containing `adb.exe` to PATH. Open a new PowerShell window and run `adb version`. [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools)
3. Enable **USB debugging** in Android **Developer options**. Connect one device using a data cable and accept the debugging prompt if it appears. Run `adb devices` and confirm that the status is `device`.
4. Open PowerShell in the installation folder and run the command below. Check the device and type `SIM` to install the APK and register the device under this Windows profile.

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\Pair.ps1
   ```

5. Launch **Diamond Deck** from the Start menu. Double-click its tray icon or open the [local editor](http://127.0.0.1:18769/). If the tray app was already running during pairing, select **Reconectar** (Reconnect).
6. Go to **Disposição → Telas e widgets** (Layout → Screens and widgets), create a screen, and add your first widgets. Select **Enviar ao dispositivo** (Send to device) to save the layout on Windows and make it available to Android.

To switch to Wi-Fi, start with a working USB connection. On the tablet, open **Configurações → Ajustes do dispositivo** (Settings → Device settings), enable **Aceitar Wi-Fi após parear por USB** (Allow Wi-Fi after USB pairing), and keep both devices on the same local network. The current implementation accepts tablet addresses in the `192.168.x.x` range and tries USB first. Return to USB if the wireless connection fails. [Troubleshooting guide in Portuguese](docs/solucao-de-problemas.md)

## Editor and Android app

- **Screens and widgets.** Create, name, reorder, or delete screens. In an empty cell, select **Adicionar widget** (Add widget) and choose a category. Drag the handle to move a widget. Select a card to change its size or settings. Each editor screen has three columns and up to 12 rows. Available sizes depend on the widget and free space.
- **Preview.** Switch between **Paisagem** (Landscape) and **Retrato** (Portrait), and between **Reais quando disponíveis** (Real data when available) and **Exemplo** (Sample). Widgets that depend on integrations can still show their connection state. Cards marked **Exemplo** show illustrative data. PC controls can trigger real actions.
- **Publishing.** The editor flags pending changes. Select **Enviar ao dispositivo** to save the layout. A tablet running an older APK may receive only compatible widget types. Check the editor messages and compare the result on the device.
- **Tablet.** Switch screens through the dashboard navigation or automatic rotation. Open **Configurações → Orientação** (Settings → Orientation) to choose automatic, landscape, or portrait. Portrait rearranges cards into up to two columns and supports vertical scrolling.
- **Theme and appearance.** Choose Ametista, Oceano, Esmeralda, Âmbar, Carmim, or Grafite. Appearance can follow the system or stay in light or dark mode. Set rotation and its interval in **Aplicativo** (App). Saved editor preferences are sent to the connected tablet.
- **About.** Open **Aplicativo → Sobre o Diamond Deck** for the version, author, repository, and licenses. The Android settings also include an About section. The Windows tray menu links to the editor page.

![Windows editor showing all six Diamond Deck themes](docs/imagens/editor-temas.png)

![Diamond Deck Android app settings and themes](docs/imagens/tablet-configuracoes.png)

These screenshots were taken in the current editor and on a physical tablet running Android 4.0.3 and Diamond Deck 0.4.8. The layout previews use sample data. [Portrait preview](docs/imagens/editor-retrato.png)

## Widgets and data sources

| Category | Examples and source |
| --- | --- |
| System and hardware | CPU, GPU, and memory usage and history, temperatures where available, drives, uptime, and processes. Metrics depend on the Windows collector, sensors, and hardware. The performance history chart uses distinct series for CPU, GPU, and RAM. |
| Media and audio | Current track, artwork, playback app, track and volume controls, microphone, output device, visualizer, and synchronized lyrics. Availability depends on the active media session, audio device, and Windows metadata. |
| Games | Running game, FPS, frame time, and 1% lows when enough data is available. Capture comes from PresentMon or a configured CSV. |
| Weather and environment | Current conditions, forecast, hourly rain, INMET alerts for configured Brazilian municipalities, and humidity from a local file. |
| Clock and productivity | Clock, date, world clocks, daily agenda, and weekly calendar. Events require the Google Calendar connection. |
| Smart home | Home Assistant entity cards with brightness and color for supported lights and volume for compatible media players. |
| Spotify | Current playback, recent history, top tracks and artists, saved albums and tracks, and connected profile. |
| AI and usage limits | Usage windows and counters from supported sources, plus optional API cost reports. [AI limits guide in Portuguese](docs/limites-de-ia.md) |
| Shortcuts | Individual or grouped buttons for applications, URLs, and system actions. Use **Cadastro de atalhos** (Shortcut catalog) to manage the available entries. |

![System dashboard on the Android tablet showing CPU, GPU, memory, drives, and uptime](docs/imagens/tablet-sistema.png)

Windows media metadata and controls are independent of the Spotify account widgets. When synchronized lyrics lookup is enabled, the agent queries LRCLIB for the identified track. Lyrics may be unavailable if there is no synchronized match. [LRCLIB](https://lrclib.net/)

## Integration setup

### Time, weather, and local files

1. In **Dados → Horário** (Data → Time), set the main time zone, for example `America/Sao_Paulo`.
2. In **Dados → Clima** (Data → Weather), find the city or enter latitude, longitude, and time zone. City search sends the entered name to Open-Meteo. To enable INMET alerts, enter the seven-digit IBGE code of the Brazilian municipality.
3. In **Dados → Relógios mundiais** (Data → World clocks), configure city names and time zones. If you reorder the list, check the city assigned to each widget.
4. In **Dados → Arquivos locais** (Data → Local files), set humidity and game CSV paths if you use custom sources. With empty fields, humidity uses `%LOCALAPPDATA%\DiamondDeck\indoor-humidity.txt` and game metrics use automatic capture.

### PresentMon

The agent starts capture automatically when the PresentMon console is available and stops it on exit. The installer bundles the tool. In development, run `.\scripts\prepare-presentmon.ps1` to obtain the version verified by packaging. Leave the game CSV field blank for automatic capture or choose an external CSV. If a game appears without FPS, check the status under **Dados → Arquivos locais**, Windows tracing permissions, and competing capture sessions.

### Google Calendar

1. In Google Cloud, enable the Google Calendar API and configure the consent screen. Create an OAuth credential for a **Desktop app** or **Web application**. For a Web credential, register `http://127.0.0.1:18769/` as a redirect URI. [Google Cloud Console](https://console.cloud.google.com/)
2. In the editor, open **Conexões → Google Calendar**, select the credential JSON, and authorize your account in the PC browser. If the external OAuth app is in testing mode, add the account as a test user.
3. Add **Agenda** or **Agenda do dia** and publish. The read-only integration queries the primary calendar, includes recurring events, and refreshes approximately once per minute while the agent is running. Reconnect in the editor if authorization expires.

### Home Assistant

1. Create a long-lived access token in your Home Assistant profile and confirm that Windows can reach the server URL.
2. Open **Conexões → Home Assistant**, enter the URL and token, connect, and save the entity selection.
3. Add a **Dispositivo Home Assistant** (Home Assistant Device) widget, choose the entity, and publish. A compatible `light` entity can provide brightness and RGB controls. A compatible `media_player` can provide volume. The controls depend on the entity's attributes.

### Spotify

1. Create an app in the Spotify Developer Dashboard and check the account requirements and user access in the app settings. [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Register exactly `http://127.0.0.1:18769/spotify/callback` as the redirect URI.
3. In **Conexões → Spotify**, enter the Client ID, choose **Autorizar no Spotify** (Authorize on Spotify), and complete authorization on the PC.
4. Add widgets from the **Spotify** category and publish. Rankings use the time periods and affinity data provided by Spotify. If the connection stops updating, authorize it again.

### Shortcuts and Windows actions

Use **Atalhos → Cadastro de atalhos** to manage entries and **Telas e widgets → Atalhos** to place them. Windows app shortcuts depend on what is installed and registered in the Start menu. Website and Maps shortcuts accept HTTP and HTTPS. The Android camera shortcut launches the camera on the device. Sleep, restart, and shutdown are disabled by default. If enabled under **Computador → Energia do computador** (Computer → PC power), the tablet still asks for confirmation.

### Local data and credentials

Layouts, preferences, and pairing data are stored in the Windows profile under `%LOCALAPPDATA%\DiamondDeck`. Windows protects integration tokens and optional API keys for the current user. Use each service's authorization and revocation controls to manage access. Leave tokens, account data, and private widget contents out of public screenshots and reports.

## Development and testing

Install Node.js with npm, JDK 11, the .NET 10 SDK, and Android Platform Tools on Windows. The Android build tooling is prepared in the local `tools/` folder. Exit the tray app before replacing Windows executables.

```powershell
npm.cmd ci
.\scripts\bootstrap-tools.ps1
.\build.ps1
.\scripts\build-windows.ps1
.\scripts\pair.ps1
.\scripts\start.ps1
```

| Command or output | Purpose |
| --- | --- |
| `build/tablet/DiamondDeck.apk` | Built and signed Android APK. |
| `build/host/` and `build/desktop/` | Windows collector and tray app. |
| `.\scripts\start.ps1` / `.\scripts\stop.ps1` | Start or stop the source checkout environment. Add `-NoTablet` to act only on Windows. |
| `.\package.ps1` | Package the built components and generate the installer in `dist/`. |
| `npm.cmd test` | Run automated checks for the grid, themes, preferences, shortcuts, and integrations. |
| `npm.cmd run test:portrait` / `npm.cmd run test:lyrics` | Validate portrait reflow and Android lyrics layout. |
| `npm.cmd run test:ui` | Exercise the editor in Microsoft Edge. Part of this suite requires the local agent. |

Keep the APK signing key and its protected data in `%LOCALAPPDATA%\DiamondDeck` so you can update the existing Android installation with the same signature.

## Documentation and support

- [Architecture, data flow, and repository layout in Portuguese](docs/arquitetura.md)
- [Troubleshooting in Portuguese](docs/solucao-de-problemas.md)
- [AI usage sources and API costs in Portuguese](docs/limites-de-ia.md)
- [Release notes in Portuguese](docs/versoes)
- [Report an issue on GitHub](https://github.com/itsmemaikon/diamond-deck/issues)

If the editor fails to open, check the tray icon and try **Reconectar** before reopening the local URL. If the tablet is offline, run `adb devices`, confirm the cable and authorization, then reopen the Android app. Retry over USB if Wi-Fi is unreliable. If a new APK fails to update an existing installation, check whether both were signed with the same key.

In an issue report, include the Diamond Deck version, Android model and version, Windows version, connection type, reproduction steps, and a screenshot with private data omitted.

## Credits

Created by [@itsmemaikon](https://github.com/itsmemaikon). [Project contributors](https://github.com/itsmemaikon/diamond-deck/graphs/contributors)

- Lucide and Bootstrap Icons provide interface icons. [Lucide license](licenses/LICENSE-Lucide) · [Bootstrap Icons license](licenses/LICENSE-Bootstrap-Icons)
- PresentMon collects frame metrics on Windows. [PresentMon license](licenses/LICENSE-PresentMon)

These licenses ship with the Windows installation under `licenses/`. The distribution also includes the Node.js and .NET license notices.
