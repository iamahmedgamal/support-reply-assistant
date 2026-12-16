param(
  [string]$OutFile,
  [string]$Hwnd = '',
  [string]$ImagePath = '',
  [int]$Scale = 2
)

$ErrorActionPreference = 'Stop'
$res = @{ ok = $false; stage = 'start'; langs = @(); lang = ''; lines = @(); text = ''; ms = 0; error = $null; rect = $null; scale = $Scale }
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$png = $null

try {
  Add-Type -AssemblyName System.Drawing
  Add-Type -AssemblyName System.Runtime.WindowsRuntime

  $code = @'
using System;
using System.Runtime.InteropServices;
public class BxRect {
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
  public static string Title(IntPtr h) {
    var s = new System.Text.StringBuilder(512);
    GetWindowText(h,s,512); return s.ToString();
  }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  public static int[] Of(IntPtr h) {
    RECT r;
    if (!GetWindowRect(h, out r)) return new int[] { 0, 0, 0, 0 };
    return new int[] { r.Left, r.Top, r.Right - r.Left, r.Bottom - r.Top };
  }
}
'@
  if (-not ('BxRect' -as [type])) { Add-Type -TypeDefinition $code -Language CSharp | Out-Null }

  if ($ImagePath) {
    # الصورة بتيجي من Electron، مفيش أي تصوير هنا
    $res.stage = 'load-image'
    if (-not (Test-Path -LiteralPath $ImagePath)) { throw 'الصورة اللي اتبعتت مش موجودة' }
    $src = New-Object System.Drawing.Bitmap($ImagePath)
    $res.rect = @{ left = 0; top = 0; width = $src.Width; height = $src.Height }
    $big = New-Object System.Drawing.Bitmap(($src.Width * $Scale), ($src.Height * $Scale))
    $g2 = [System.Drawing.Graphics]::FromImage($big)
    $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g2.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g2.DrawImage($src, 0, 0, $big.Width, $big.Height)
    $g2.Dispose()
    $src.Dispose()
  } else {
    if (-not $Hwnd) { throw 'مفيش صورة ولا مقبض نافذة' }
    $res.stage = 'capture'
    [IntPtr]$windowHandle = [IntPtr][int64]$Hwnd
    $r = [BxRect]::Of( $windowHandle)
    if ($r[2] -le 0 -or $r[3] -le 0) { throw 'مقدرتش أجيب مقاس النافذة' }
    $res.rect = @{ left = $r[0]; top = $r[1]; width = $r[2]; height = $r[3] }

    $bmp = New-Object System.Drawing.Bitmap($r[2], $r[3])
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $before = [BxRect]::Title( $windowHandle)
    if ($before -notmatch 'beehive|بيهيف') { throw 'افتح تبويب بيهايف' }
    $dc = $g.GetHdc()
    try {
      if (-not [BxRect]::PrintWindow( $windowHandle, $dc, 2)) { throw 'تعذّر التقاط النافذة' }
    } finally { $g.ReleaseHdc($dc); $g.Dispose() }
    if ([BxRect]::Title( $windowHandle) -ne $before) { throw 'اتغيّر التبويب أثناء القراءة' }
    $Scale = [Math]::Max(1,[Math]::Min($Scale,[Math]::Floor(4096/[Math]::Max($r[2],$r[3]))))

    $big = New-Object System.Drawing.Bitmap(($r[2] * $Scale), ($r[3] * $Scale))
    $g2 = [System.Drawing.Graphics]::FromImage($big)
    $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g2.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g2.DrawImage($bmp, 0, 0, $big.Width, $big.Height)
    $g2.Dispose()
    $bmp.Dispose()
  }

  $png = Join-Path $env:TEMP ('beehive-ocr-' + [Guid]::NewGuid().ToString('N') + '.png')
  $big.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
  $big.Dispose()

  $res.stage = 'winrt'
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Storage.StorageFile, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime]

  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]

  $langs = @()
  foreach ($l in [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages) { $langs += $l.LanguageTag }
  $res.langs = $langs

  $engine = $null
  foreach ($tag in @('ar-SA', 'ar-EG', 'ar', 'en-US', 'en-GB')) {
    try {
      $langObj = [Windows.Globalization.Language]::new($tag)
      $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($langObj)
    } catch { $engine = $null }
    if ($null -ne $engine) { $res.lang = $tag; break }
  }
  if ($null -eq $engine) { throw ('مفيش حزمة OCR عربي أو إنجليزي. المتاح: ' + ($langs -join ', ')) }

  $res.stage = 'decode'
  $fileTask = $asTaskGeneric.MakeGenericMethod([Windows.Storage.StorageFile]).Invoke($null, @([Windows.Storage.StorageFile]::GetFileFromPathAsync($png)))
  $fileTask.Wait(-1) | Out-Null
  $file = $fileTask.Result

  $streamTask = $asTaskGeneric.MakeGenericMethod([Windows.Storage.Streams.IRandomAccessStream]).Invoke($null, @($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)))
  $streamTask.Wait(-1) | Out-Null
  $stream = $streamTask.Result

  $decTask = $asTaskGeneric.MakeGenericMethod([Windows.Graphics.Imaging.BitmapDecoder]).Invoke($null, @([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)))
  $decTask.Wait(-1) | Out-Null
  $decoder = $decTask.Result

  $bmpTask = $asTaskGeneric.MakeGenericMethod([Windows.Graphics.Imaging.SoftwareBitmap]).Invoke($null, @($decoder.GetSoftwareBitmapAsync()))
  $bmpTask.Wait(-1) | Out-Null
  $soft = $bmpTask.Result

  $res.stage = 'recognize'
  $ocrTask = $asTaskGeneric.MakeGenericMethod([Windows.Media.Ocr.OcrResult]).Invoke($null, @($engine.RecognizeAsync($soft)))
  $ocrTask.Wait(-1) | Out-Null
  $result = $ocrTask.Result

  $out = New-Object System.Collections.ArrayList
  $all = New-Object System.Collections.ArrayList
  foreach ($line in $result.Lines) {
    $minX = [double]::MaxValue; $minY = [double]::MaxValue; $maxX = 0.0; $maxY = 0.0
    foreach ($word in $line.Words) {
      $wr = $word.BoundingRect
      if ($wr.X -lt $minX) { $minX = $wr.X }
      if ($wr.Y -lt $minY) { $minY = $wr.Y }
      if (($wr.X + $wr.Width) -gt $maxX) { $maxX = $wr.X + $wr.Width }
      if (($wr.Y + $wr.Height) -gt $maxY) { $maxY = $wr.Y + $wr.Height }
    }
    if ($minX -eq [double]::MaxValue) { continue }
    [void]$out.Add([pscustomobject]@{
      text = $line.Text
      l = [int]($minX / $Scale); tp = [int]($minY / $Scale)
      w = [int](($maxX - $minX) / $Scale); h = [int](($maxY - $minY) / $Scale)
    })
    [void]$all.Add($line.Text)
  }
  $res.lines = @($out)
  $res.text = ($all -join "`r`n")
  $res.ok = $true
  $res.stage = 'done'
} catch {
  $res.ok = $false
  $res.error = $_.Exception.Message
} finally {
  $res.ms = [int]$sw.ElapsedMilliseconds
  if ($stream) { try { $stream.Dispose() } catch { } }
  if ($soft) { try { $soft.Dispose() } catch { } }
  if ($png -and (Test-Path $png)) { try { Remove-Item $png -Force } catch { } }
  $json = $res | ConvertTo-Json -Depth 7 -Compress
  [System.IO.File]::WriteAllText($OutFile, $json, (New-Object System.Text.UTF8Encoding($false)))
}
