# Guide: How to Build an Android APK for ChatApp

Since this project is built using Expo, the recommended and easiest way to generate a standalone `.apk` file is using **EAS (Expo Application Services) Build**.

---

## 🛠️ Step 1: Install EAS CLI
First, install the Expo Application Services Command Line Interface globally on your computer:
```bash
npm install -g eas-cli
```

---

## 🔑 Step 2: Create an Expo Account & Log In
You need a free Expo account to compile your app.
1. Sign up at [expo.dev](https://expo.dev) if you haven't already.
2. In your terminal, log in using:
   ```bash
   eas login
   ```

---

## ⚙️ Step 3: Configure EAS Build
Navigate to your `frontend` directory and initialize EAS:
```bash
cd frontend
eas build:configure
```
- When prompted, choose **Android**.
- This will automatically create an `eas.json` file in your `frontend` folder.

---

## 📝 Step 4: Configure `eas.json` for APK Output
By default, EAS generates an `.aab` (Android App Bundle) file for Google Play Store upload. To get an installable `.apk` file, we need to create a **preview** profile.

Open `frontend/eas.json` and verify or update it to match this structure:
```json
{
  "cli": {
    "version": ">= 9.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {}
  },
  "submit": {
    "production": {}
  }
}
```

---

## 🚀 Step 5: Start the Build Process

Run the build command for Android using the `preview` profile we configured:
```bash
eas build -p android --profile preview
```

### What happens next?
1. **Keystore Generation**: EAS will ask if it should generate a keystore for you. Press **Y** (Yes).
2. **Cloud Compilation**: Expo's servers will bundle your JavaScript and compile the native Java/Kotlin code into an APK.
3. **Download Link**: Once finished (usually takes 5–10 minutes), EAS will display a QR code and a direct link to download the `.apk` file.

---

## 📲 Step 6: Install the APK on your Phone
1. Click the download link or scan the QR code printed in the terminal.
2. Download the `.apk` file on your Android device.
3. Tap the file to install it. If prompted, allow **"Install from unknown sources"** in your phone settings.
