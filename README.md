# 🎬 PucheCine — Automatizador de Entradas de Cine

<div align="center">

![.NET](https://img.shields.io/badge/.NET-9.0-512BD4?style=for-the-badge&logo=dotnet)
![C#](https://img.shields.io/badge/C%23-239120?style=for-the-badge&logo=c-sharp)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)

**Genera entradas de cine personalizadas en PDF y las envía por email a cada asistente, de forma completamente automática.**

[🇪🇸 Español](#-descripción) · [🇬🇧 English](#-english-summary)

</div>

---

## 📖 Descripción

PucheCine es una aplicación de consola en C# (.NET 9) creada para un cine amateur en casa ("PucheCine"). Con un solo comando (`dotnet run`), el programa:

1. **Lee la sesión** desde `Config/sesion.json` (película, fecha, lugar).
2. **Consulta la API de TMDB** para obtener el póster, director y metadatos de la película.
3. **Genera un PDF personalizado** por asistente (con nombre, butaca y número de ticket únicos) a partir de `Assets/Templates/TicketTemplate.html`.
4. **Envía un correo** a cada asistente con el PDF adjunto y un cuerpo HTML estilizado.

---

## 🛠️ Tecnologías

| Librería / Servicio | Uso |
|---|---|
| **PuppeteerSharp** v21 | Renderizado HTML → PDF usando Chromium/Edge |
| **Newtonsoft.Json** | Lectura del archivo `sesion.json` |
| **TMDB API** | Póster, director y metadatos de la película |
| **System.Net.Mail** | Envío de correos vía SMTP (Gmail) |
| **.NET 9 / C#** | Plataforma de ejecución |

---

## 📁 Estructura del Proyecto

```
PucheCine/
├── 📄 .gitignore
├── 📄 LICENSE
├── 📄 README.md
│
├── 📂 Assets/
│   ├── Templates/
│   │   ├── TicketTemplate.html    ← Plantilla PDF (HTML + CSS)
│   │   └── EmailTemplate.html     ← Plantilla del cuerpo del email
│   └── Data/
│       ├── asistentes.example.csv ← Formato de ejemplo (sin datos reales)
│       └── asistentes.csv         ← ⚠️ Tu lista real — en .gitignore
│
├── 📂 Config/
│   ├── sesion.template.json       ← Plantilla de configuración (sin secretos)
│   └── sesion.json                ← ⚠️ Tu config real — en .gitignore
│
├── 📂 Output/
│   └── PDF/                       ← PDFs generados — en .gitignore
│
└── 📂 src/                        ← Proyecto C# principal
    ├── Program.cs
    └── EnviarEntradas.csproj
```

---

## ⚙️ Instalación y Configuración

### 1. Requisitos previos

- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- Una cuenta de Gmail con **Contraseña de Aplicación** habilitada
- Una cuenta en [TMDB](https://www.themoviedb.org/) con API Key gratuita

### 2. Clonar el repositorio

```bash
git clone https://github.com/60F10/PucheCine.git
cd PucheCine
```

### 3. Configurar `Config/sesion.json`

```bash
copy Config\sesion.template.json Config\sesion.json
```

Edita `Config/sesion.json`:

```json
{
  "pelicula": "El señor de los anillos el retorno del rey",
  "fecha": "03/03/26",
  "hora": "18:00",
  "lugar": "Salón de casa",
  "tmdb": {
    "apiKey": "TU_API_KEY_DE_TMDB",
    "bearerToken": "TU_BEARER_TOKEN_DE_TMDB"
  },
  "correo": {
    "remitente": "tu.correo@gmail.com",
    "nombre": "NOMBRE_DE_TU_CINE",
    "passwordApp": "CONTRASEÑA_DE_APP_DE_GOOGLE"
  }
}
```

### 4. Añadir asistentes

Edita `Assets/Data/asistentes.csv`:

```csv
Nombre,Correo
Juan García,juan@ejemplo.com
María López,maria@ejemplo.com
```

### 5. Ejecutar

```bash
cd src
dotnet run
```

---

## 🔑 Cómo obtener las credenciales

### API Key de TMDB
1. Crea una cuenta gratuita en [themoviedb.org](https://www.themoviedb.org/)
2. Ve a **Configuración → API** y solicita una API Key (tipo "Developer")
3. Copia la **API Key (v3 auth)** y el **Bearer Token (v4 auth)**

### Contraseña de Aplicación de Gmail
> ⚠️ No uses tu contraseña normal de Gmail, necesitas una **Contraseña de App**.

1. Activa la [Verificación en dos pasos](https://myaccount.google.com/signinoptions/two-step-verification) en tu cuenta Google
2. Ve a [Contraseñas de aplicación](https://myaccount.google.com/apppasswords)
3. Selecciona **"Correo"** y **"Windows"** → Genera
4. Copia las 16 letras generadas en `passwordApp`

---

## 🖨️ Sobre la generación de PDF

PuppeteerSharp utiliza un navegador en modo headless. En Windows, el programa detecta automáticamente **Microsoft Edge** o **Google Chrome** del sistema. Solo descarga Chromium si no hay ninguno instalado (~150 MB, solo la primera vez).

---

## 🔒 Seguridad

> **`Config/sesion.json` y `Assets/Data/asistentes.csv` están en `.gitignore` y nunca se subirán al repositorio.**

Para verificarlo antes de cada commit:
```bash
git status   # ninguno de esos archivos debe aparecer
```

---

## 📜 English Summary

**PucheCine** is a C# (.NET 9) console app that automates movie ticket creation and delivery for home cinema events. It reads a session config (JSON), fetches movie data from TMDB, generates a personalized PDF ticket per attendee using PuppeteerSharp (HTML→PDF), and sends it via Gmail SMTP.

**Quick start:** copy `Config/sesion.template.json` → `Config/sesion.json`, fill in your TMDB API key and Gmail App Password, edit `Assets/Data/asistentes.csv`, then `cd src && dotnet run`.

---

## 📄 Licencia

Distribuido bajo la [Licencia MIT](LICENSE). Úsalo, modifícalo y compártelo libremente.

---

<div align="center">
Hecho con ❤️ por <a href="https://github.com/60F10">Raúl Gómez Ledesma</a>
</div>
