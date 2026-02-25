// ============================================================
//  PucheCine — Automatización completa de envío de entradas
//
//  Estructura del proyecto:
//    PucheCine/
//    ├── src/               ← aquí está este Program.cs
//    ├── Assets/
//    │   ├── Templates/     ← TicketTemplate.html, EmailTemplate.html
//    │   └── Data/          ← asistentes.csv
//    ├── Config/            ← sesion.json (en .gitignore)
//    └── Output/PDF/        ← PDFs generados (en .gitignore)
//
//  Ejecución (desde la carpeta src/):
//    dotnet run
// ============================================================

using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Mail;
using System.Text;
using System.Threading.Tasks;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using PuppeteerSharp;
using PuppeteerSharp.Media;

// ── Rutas base ───────────────────────────────────────────────────
// AppContext.BaseDirectory apunta a src/bin/Debug/net9.0/
// Subimos 4 niveles para llegar a la raíz del repo (PucheCine/)
string dirEjecucion = AppContext.BaseDirectory;
string raizRepo     = Path.GetFullPath(Path.Combine(dirEjecucion, "..", "..", "..", ".."));

string dirPdf        = Path.Combine(raizRepo, "Output", "PDF");
string csvAsistentes = Path.Combine(raizRepo, "Assets", "Data", "asistentes.csv");
string htmlTicket    = Path.Combine(raizRepo, "Assets", "Templates", "TicketTemplate.html");
string htmlEmail     = Path.Combine(raizRepo, "Assets", "Templates", "EmailTemplate.html");
string sesionJson    = Path.Combine(raizRepo, "Config", "sesion.json");

// ── Limpieza de la sesión anterior ───────────────────────────────
if (Directory.Exists(dirPdf))
{
    Console.WriteLine("🧹 Limpiando PDFs de la sesión anterior para empezar de cero...");
    foreach (string archivo in Directory.GetFiles(dirPdf, "*.pdf"))
    {
        try   { File.Delete(archivo); }
        catch (Exception ex) { Console.WriteLine($"⚠️  No se pudo borrar {Path.GetFileName(archivo)}: {ex.Message}"); }
    }
    Console.WriteLine("✨ Carpeta de PDFs lista para la nueva sesión.");
}
Directory.CreateDirectory(dirPdf);

// ── 1. Leer sesion.json ───────────────────────────────────────────
Console.WriteLine("📋 Leyendo configuración de sesion.json...");
if (!File.Exists(sesionJson))
{
    Console.WriteLine($"❌ No se encontró Config/sesion.json en: {sesionJson}");
    Console.WriteLine("   💡 Copia Config/sesion.template.json → Config/sesion.json y rellena tus datos.");
    return;
}

JObject sesion = JObject.Parse(File.ReadAllText(sesionJson));

string tituloBusqueda = sesion["pelicula"]!.ToString();
string fecha          = sesion["fecha"]!.ToString();
string hora           = sesion["hora"]!.ToString();
string lugar          = sesion["lugar"]!.ToString();
string tmdbApiKey     = sesion["tmdb"]!["apiKey"]!.ToString();
string emailRemitente = sesion["correo"]!["remitente"]!.ToString();
string emailNombre    = sesion["correo"]!["nombre"]!.ToString();
string emailPassword  = sesion["correo"]!["passwordApp"]!.ToString();

// ── 2. Consultar API de TMDB ──────────────────────────────────────
Console.WriteLine($"\n🎬 Buscando '{tituloBusqueda}' en TMDB...");

string posterUrl = "";
string director  = "Desconocido";
string imdbId    = "";
string titulo    = tituloBusqueda;
string año       = DateTime.Now.Year.ToString();

using (HttpClient http = new HttpClient())
{
    http.DefaultRequestHeaders.Accept.Add(
        new System.Net.Http.Headers.MediaTypeWithQualityHeaderValue("application/json"));

    // 2a. Buscar película
    string searchUrl = $"https://api.themoviedb.org/3/search/movie?api_key={tmdbApiKey}&query={Uri.EscapeDataString(tituloBusqueda)}&language=es-ES";
    HttpResponseMessage searchResp = await http.GetAsync(searchUrl);

    if (!searchResp.IsSuccessStatusCode)
    {
        Console.WriteLine($"❌ Error al consultar TMDB: {searchResp.StatusCode}");
        return;
    }

    JObject searchJson = JObject.Parse(await searchResp.Content.ReadAsStringAsync());
    JArray? resultados = searchJson["results"] as JArray;

    if (resultados == null || !resultados.Any())
    {
        Console.WriteLine("⚠️  No se encontraron resultados en TMDB. Continuando sin datos de la API.");
    }
    else
    {
        JToken peli = resultados[0]!;
        int movieId = peli["id"]!.Value<int>();
        titulo      = peli["title"]!.ToString();
        string posterPath = peli["poster_path"]?.ToString() ?? "";
        posterUrl   = string.IsNullOrEmpty(posterPath)
                        ? ""
                        : $"https://image.tmdb.org/t/p/w500{posterPath}";

        string releaseDate = peli["release_date"]?.ToString() ?? "";
        if (releaseDate.Length >= 4) año = releaseDate[..4];

        Console.WriteLine($"✅ Película encontrada: {titulo} ({año}) [TMDB ID: {movieId}]");

        // 2b. Obtener detalles (director + IMDb ID)
        string detailsUrl = $"https://api.themoviedb.org/3/movie/{movieId}?api_key={tmdbApiKey}&append_to_response=credits&language=es-ES";
        HttpResponseMessage detailsResp = await http.GetAsync(detailsUrl);

        if (detailsResp.IsSuccessStatusCode)
        {
            JObject detalles = JObject.Parse(await detailsResp.Content.ReadAsStringAsync());
            imdbId = detalles["imdb_id"]?.ToString() ?? "";

            var crew = detalles["credits"]?["crew"] as JArray;
            if (crew != null)
            {
                var directorEntry = crew.FirstOrDefault(c => c["job"]?.ToString() == "Director");
                if (directorEntry != null)
                    director = directorEntry["name"]?.ToString() ?? "Desconocido";
            }

            Console.WriteLine($"   Director: {director}");
            Console.WriteLine($"   IMDb ID:  {imdbId}");
        }
    }
}

// ── 3. Localizar navegador para PuppeteerSharp ───────────────────
// Preferimos usar Edge o Chrome del sistema (siempre funciona en Windows)
// y solo descargamos Chromium si no hay ninguno instalado.
Console.WriteLine("\n🌐 Buscando navegador compatible...");

string? browserExecutable = null;
string[] candidatos = new[]
{
    // Microsoft Edge (viene preinstalado en Windows 10/11)
    @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    // Google Chrome
    @"C:\Program Files\Google\Chrome\Application\chrome.exe",
    @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
};
foreach (string ruta in candidatos)
{
    if (File.Exists(ruta)) { browserExecutable = ruta; break; }
}

if (browserExecutable != null)
{
    Console.WriteLine($"✅ Usando navegador del sistema: {Path.GetFileName(browserExecutable)}");
}
else
{
    // Fallback: descargar Chromium en AppData (fuera del repo)
    string chromiumCachePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "PuppeteerChromium");
    Console.WriteLine("   ⏳ No se encontró Edge ni Chrome — descargando Chromium (~150 MB)...");
    Console.WriteLine("   (puede tardar 3-10 min según la conexión, es solo una vez)");
    var fetcher = new BrowserFetcher(new BrowserFetcherOptions { Path = chromiumCachePath });
    await fetcher.DownloadAsync();
    Console.WriteLine($"✅ Chromium listo (caché en: {chromiumCachePath}).");
}

// ── 4. Leer CSV de asistentes ────────────────────────────────────
if (!File.Exists(csvAsistentes))
{
    Console.WriteLine($"❌ No se encontró: {csvAsistentes}");
    Console.WriteLine("   💡 Crea Assets/Data/asistentes.csv con el formato: Nombre,Correo");
    return;
}
string[] lineas = File.ReadAllLines(csvAsistentes, Encoding.UTF8);

// ── 5. Leer plantillas HTML ──────────────────────────────────────
if (!File.Exists(htmlTicket))
{
    Console.WriteLine($"❌ No se encontró TicketTemplate.html en: {htmlTicket}");
    return;
}
if (!File.Exists(htmlEmail))
{
    Console.WriteLine($"❌ No se encontró EmailTemplate.html en: {htmlEmail}");
    return;
}

string plantillaPdf   = File.ReadAllText(htmlTicket, Encoding.UTF8);
string plantillaEmail = File.ReadAllText(htmlEmail,  Encoding.UTF8);

// ── 6. Preparar datos de película ────────────────────────────────
string[] filas = { "A", "B", "C", "D", "E" };
Random rnd = new Random();

string tituloBarcode = System.Text.RegularExpressions.Regex.Replace(titulo, @"[^A-Za-z0-9]", "");
if (tituloBarcode.Length > 15) tituloBarcode = tituloBarcode[..15];

string prefijo = new string(titulo.ToUpper()
    .Where(c => "BCDFGHJKLMNPQRSTVWXYZ".Contains(c))
    .Take(3)
    .ToArray());
if (prefijo.Length < 3) prefijo = (prefijo + "XXX")[..3];

Console.WriteLine($"\n🎫 Procesando {lineas.Length - 1} asistente(s)...\n");

// ── 7. Bucle principal por asistente ─────────────────────────────
for (int i = 1; i < lineas.Length; i++)
{
    if (string.IsNullOrWhiteSpace(lineas[i])) continue;

    string[] datos = lineas[i].Split(',');
    if (datos.Length < 2) continue;

    string nombre = datos[0].Trim();
    string correo = datos[1].Trim();

    string fila    = filas[rnd.Next(filas.Length)];
    int    asiento = rnd.Next(1, 21);
    string butaca  = $"{fila}-{asiento}";
    string ticketId = $"PC-{prefijo}-{año}-{rnd.Next(100, 999)}";

    Console.WriteLine($"─────────────────────────────────────────");
    Console.WriteLine($"👤 Asistente: {nombre} <{correo}>");
    Console.WriteLine($"   Butaca:     {butaca}  |  Ticket: {ticketId}");

    // ── 7a. Inyectar datos en plantilla PDF ──────────────────────
    string htmlPdf = plantillaPdf
        .Replace("{{NOMBRE}}",        nombre)
        .Replace("{{TITULO}}",        titulo)
        .Replace("{{DIRECTOR}}",      director)
        .Replace("{{FECHA}}",         fecha)
        .Replace("{{HORA}}",          hora)
        .Replace("{{LUGAR}}",         lugar)
        .Replace("{{BUTACA}}",        butaca)
        .Replace("{{TICKET_ID}}",     ticketId)
        .Replace("{{IMDB_ID}}",       imdbId)
        .Replace("{{POSTER_URL}}",    posterUrl)
        .Replace("{{AÑO}}",           año)
        .Replace("{{TITULO_BARCODE}}", tituloBarcode);

    // ── 7b. Generar PDF con PuppeteerSharp ───────────────────────
    Console.Write($"   📄 Generando PDF...");
    string nombreArchivo = nombre.Replace(" ", "_");
    string pdfPath = Path.Combine(dirPdf, $"Entrada_{nombreArchivo}.pdf");

    var launchOptions = new LaunchOptions
    {
        Headless = true,
        Args = new[] {
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-gpu",
            "--disable-dev-shm-usage",
            "--no-first-run"
        }
    };
    if (browserExecutable != null)
        launchOptions.ExecutablePath = browserExecutable;

    using (IBrowser browser = await Puppeteer.LaunchAsync(launchOptions))
    using (IPage page = await browser.NewPageAsync())
    {
        await page.SetContentAsync(htmlPdf, new NavigationOptions
        {
            WaitUntil = new[] { WaitUntilNavigation.Networkidle0 },
            Timeout = 30000
        });

        await page.PdfAsync(pdfPath, new PdfOptions
        {
            PrintBackground = true,
            Width  = "600px",
            Height = "1700px",
            MarginOptions = new MarginOptions
            {
                Top    = "0px",
                Bottom = "0px",
                Left   = "0px",
                Right  = "0px"
            }
        });
    }
    Console.WriteLine($" ✅ Guardado en: {Path.GetFileName(pdfPath)}");

    // ── 7c. Inyectar datos en plantilla de email ──────────────────
    string htmlCorreo = plantillaEmail
        .Replace("{{NOMBRE}}",        nombre)
        .Replace("{{TITULO}}",        titulo)
        .Replace("{{DIRECTOR}}",      director)
        .Replace("{{FECHA}}",         fecha)
        .Replace("{{HORA}}",          hora)
        .Replace("{{LUGAR}}",         lugar)
        .Replace("{{BUTACA}}",        butaca)
        .Replace("{{TICKET_ID}}",     ticketId)
        .Replace("{{IMDB_ID}}",       imdbId)
        .Replace("{{POSTER_URL}}",    posterUrl)
        .Replace("{{AÑO}}",           año)
        .Replace("{{TITULO_BARCODE}}", tituloBarcode);

    // ── 7d. Enviar correo SMTP ────────────────────────────────────
    Console.Write($"   📧 Enviando correo...");

    using MailMessage mail = new MailMessage();
    mail.From       = new MailAddress(emailRemitente, emailNombre);
    mail.To.Add(correo);
    mail.Subject    = $"🎬 Tu entrada para PucheCine — {titulo}";
    mail.Body       = htmlCorreo;
    mail.IsBodyHtml = true;
    mail.BodyEncoding    = Encoding.UTF8;
    mail.SubjectEncoding = Encoding.UTF8;

    if (File.Exists(pdfPath))
        mail.Attachments.Add(new Attachment(pdfPath));
    else
        Console.WriteLine($"\n   ⚠️  PDF no encontrado, el correo se enviará sin adjunto.");

    using SmtpClient smtp = new SmtpClient("smtp.gmail.com", 587);
    smtp.Credentials = new NetworkCredential(emailRemitente, emailPassword);
    smtp.EnableSsl   = true;

    try
    {
        smtp.Send(mail);
        Console.WriteLine(" ✅ Enviado correctamente.");
    }
    catch (Exception ex)
    {
        Console.WriteLine($"\n   ❌ Error al enviar: {ex.Message}");
    }
}

Console.WriteLine("\n═══════════════════════════════════════════");
Console.WriteLine("✅ ¡Proceso completado! Todas las entradas han sido procesadas.");
Console.WriteLine("═══════════════════════════════════════════");
