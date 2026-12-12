# Como gerar e instalar o APK — Academia Nexus

O projeto já está configurado como um aplicativo Android nativo completo com **Capacitor** na pasta `android/` (tela cheia imersiva horizontal, aceleração de hardware WebGL, `largeHeap` para cenas 3D, ícone oficial da Academia Nexus, splash screen e botão Voltar nativo).

## Opção 1 — Gerar o APK direto pelo celular (sem PC) usando GitHub Actions

1. Exporte este projeto para um repositório no **GitHub** (pelo botão de exportar do AI Studio ou `git push`).
2. Abra seu repositório no GitHub e toque na aba **Actions**.
3. Clique no workflow **Build Android APK** (ele já inicia automaticamente ao enviar o código, ou clique em **Run workflow**).
4. Quando terminar (cerca de 2 a 3 minutos), role até **Artifacts** e baixe **AcademiaNexus-Android-APK**.
5. Extraia o ZIP no celular e toque em **`AcademiaNexus-Android.apk`** para instalar!

## Opção 2 — Gerar o APK no PC (Android Studio ou terminal)

Requisitos: Node.js 22+, Java 21 (JDK) e Android SDK (Android Studio).

```bash
npm install
npm run android:apk
```

O arquivo APK será gerado em:
`android/app/build/outputs/apk/debug/app-debug.apk`

Ou abra no Android Studio para gerar um APK/AAB assinado de produção:

```bash
npm run android:sync
npm run android:open
```
