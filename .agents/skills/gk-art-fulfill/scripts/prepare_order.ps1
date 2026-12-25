param(
  [Parameter(Mandatory = $true)]
  [string]$OutDir,

  [int]$Cols = 4,
  [int]$Rows = 4,
  [int]$CanvasWidth = 2048,
  [int]$CanvasHeight = 2048,

  [ValidateSet('cyan', 'magenta', 'opaque')]
  [string]$KeyColor = 'magenta',

  [double]$CellPaddingPct = 0.06,

  [string[]]$Refs = @(),

  [string]$PadSource = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

function Get-KeyDrawingColor([string]$Name) {
  switch ($Name) {
    'cyan' { return [System.Drawing.Color]::FromArgb(255, 0, 255, 255) }
    'magenta' { return [System.Drawing.Color]::FromArgb(255, 255, 0, 255) }
    'opaque' { return [System.Drawing.Color]::FromArgb(255, 14, 15, 20) }
  }
}

function Get-GuideColor([string]$Name) {
  switch ($Name) {
    'cyan' { return [System.Drawing.Color]::FromArgb(180, 0, 96, 110) }
    'magenta' { return [System.Drawing.Color]::FromArgb(180, 96, 0, 96) }
    'opaque' { return [System.Drawing.Color]::FromArgb(180, 90, 96, 114) }
  }
}

function Resolve-FullPath([string]$PathValue) {
  return [System.IO.Path]::GetFullPath($PathValue)
}

if ($Cols -lt 1 -or $Rows -lt 1 -or $CanvasWidth -lt 64 -or $CanvasHeight -lt 64) {
  throw 'Cols, Rows must be >= 1 and CanvasWidth/CanvasHeight must be >= 64.'
}

$fullOutDir = Resolve-FullPath $OutDir
New-Item -ItemType Directory -Force -Path $fullOutDir | Out-Null

$bgColor = Get-KeyDrawingColor $KeyColor
$guideColor = Get-GuideColor $KeyColor

$summary = [ordered]@{
  outDir = $fullOutDir
  keyColor = $KeyColor
  canvasWidth = $CanvasWidth
  canvasHeight = $CanvasHeight
  cols = $Cols
  rows = $Rows
  blueprintPath = $null
  paddedSourcePath = $null
  padMetaPath = $null
  refs = @()
}

# 1. Generate native-aspect-ratio blueprint grid
$blueprintPath = Join-Path $fullOutDir 'blueprint.png'
$bpBmp = $null
$bpG = $null
$gridPen = $null
$safePen = $null
$borderPen = $null

try {
  $bpBmp = New-Object System.Drawing.Bitmap($CanvasWidth, $CanvasHeight, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $bpG = [System.Drawing.Graphics]::FromImage($bpBmp)
  $bpG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  $bpG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $bpG.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
  $bpG.Clear($bgColor)

  $gridPen = New-Object System.Drawing.Pen($guideColor, 2)
  $safePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(115, $guideColor.R, $guideColor.G, $guideColor.B), 1)
  $safePen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
  $borderPen = New-Object System.Drawing.Pen($guideColor, 3)

  $cellW = $CanvasWidth / [double]$Cols
  $cellH = $CanvasHeight / [double]$Rows
  $padX = $cellW * $CellPaddingPct
  $padY = $cellH * $CellPaddingPct

  for ($c = 1; $c -lt $Cols; $c++) {
    $x = [int][Math]::Round($c * $cellW)
    $bpG.DrawLine($gridPen, $x, 0, $x, $CanvasHeight)
  }
  for ($r = 1; $r -lt $Rows; $r++) {
    $y = [int][Math]::Round($r * $cellH)
    $bpG.DrawLine($gridPen, 0, $y, $CanvasWidth, $y)
  }

  for ($r = 0; $r -lt $Rows; $r++) {
    for ($c = 0; $c -lt $Cols; $c++) {
      $sx = [int][Math]::Round($c * $cellW + $padX)
      $sy = [int][Math]::Round($r * $cellH + $padY)
      $sw = [int][Math]::Max(1, [Math]::Round($cellW - 2 * $padX))
      $sh = [int][Math]::Max(1, [Math]::Round($cellH - 2 * $padY))
      $bpG.DrawRectangle($safePen, $sx, $sy, $sw, $sh)
    }
  }

  $bpG.DrawRectangle($borderPen, 1, 1, $CanvasWidth - 3, $CanvasHeight - 3)
  $bpBmp.Save($blueprintPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $summary.blueprintPath = $blueprintPath
} finally {
  if ($borderPen) { $borderPen.Dispose() }
  if ($safePen) { $safePen.Dispose() }
  if ($gridPen) { $gridPen.Dispose() }
  if ($bpG) { $bpG.Dispose() }
  if ($bpBmp) { $bpBmp.Dispose() }
}

# 2. Prepare positive references (4x nearest-neighbor upscale when <= 512 px)
if ($Refs.Count -gt 0) {
  $refsDir = Join-Path $fullOutDir 'refs'
  New-Item -ItemType Directory -Force -Path $refsDir | Out-Null

  $idx = 1
  foreach ($refPathRaw in $Refs) {
    if ([string]::IsNullOrWhiteSpace($refPathRaw)) { continue }
    $refPath = Resolve-FullPath $refPathRaw
    if (-not (Test-Path -LiteralPath $refPath)) {
      throw "Reference image not found: $refPath"
    }

    $srcImg = $null
    $dstBmp = $null
    $dstG = $null
    try {
      $srcImg = [System.Drawing.Image]::FromFile($refPath)
      $srcW = $srcImg.Width
      $srcH = $srcImg.Height
      $ext = [System.IO.Path]::GetExtension($refPath).ToLowerInvariant()
      if ($srcW -le 512 -and $srcH -le 512) {
        $dstW = $srcW * 4
        $dstH = $srcH * 4
        $outRef = Join-Path $refsDir ("ref_{0}_4x.png" -f $idx)
        $dstBmp = New-Object System.Drawing.Bitmap($dstW, $dstH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $dstG = [System.Drawing.Graphics]::FromImage($dstBmp)
        $dstG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
        $dstG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
        $dstG.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
        $dstG.Clear([System.Drawing.Color]::Transparent)
        $dstG.DrawImage($srcImg, (New-Object System.Drawing.Rectangle(0, 0, $dstW, $dstH)), (New-Object System.Drawing.Rectangle(0, 0, $srcW, $srcH)), [System.Drawing.GraphicsUnit]::Pixel)
        $dstBmp.Save($outRef, [System.Drawing.Imaging.ImageFormat]::Png)
        $summary.refs += [ordered]@{
          source = $refPath
          output = $outRef
          scale = '4x'
          size = "${dstW}x${dstH}"
        }
      } else {
        $outRef = Join-Path $refsDir ("ref_{0}{1}" -f $idx, $ext)
        Copy-Item -LiteralPath $refPath -Destination $outRef -Force
        $summary.refs += [ordered]@{
          source = $refPath
          output = $outRef
          scale = '1x'
          size = "${srcW}x${srcH}"
        }
      }
    } finally {
      if ($dstG) { $dstG.Dispose() }
      if ($dstBmp) { $dstBmp.Dispose() }
      if ($srcImg) { $srcImg.Dispose() }
    }
    $idx++
  }
}

# 3. Optional lossless paint-over source padding (e.g., 1:4 strip -> 9:16 canvas)
if (-not [string]::IsNullOrWhiteSpace($PadSource)) {
  $padSrcPath = Resolve-FullPath $PadSource
  if (-not (Test-Path -LiteralPath $padSrcPath)) {
    throw "PadSource image not found: $padSrcPath"
  }

  $srcImg = $null
  $padBmp = $null
  $padG = $null
  try {
    $srcImg = [System.Drawing.Image]::FromFile($padSrcPath)
    $srcW = $srcImg.Width
    $srcH = $srcImg.Height
    $scale = [Math]::Min($CanvasWidth / [double]$srcW, $CanvasHeight / [double]$srcH)
    if ($scale -ge 1.0) {
      $drawW = $srcW
      $drawH = $srcH
    } else {
      $drawW = [int][Math]::Max(1, [Math]::Floor($srcW * $scale))
      $drawH = [int][Math]::Max(1, [Math]::Floor($srcH * $scale))
    }
    $destX = [int][Math]::Floor(($CanvasWidth - $drawW) / 2.0)
    $destY = [int][Math]::Floor(($CanvasHeight - $drawH) / 2.0)

    $padBmp = New-Object System.Drawing.Bitmap($CanvasWidth, $CanvasHeight, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $padG = [System.Drawing.Graphics]::FromImage($padBmp)
    $padG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
    $padG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $padG.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    $padG.Clear($bgColor)
    $padG.DrawImage($srcImg, (New-Object System.Drawing.Rectangle($destX, $destY, $drawW, $drawH)), (New-Object System.Drawing.Rectangle(0, 0, $srcW, $srcH)), [System.Drawing.GraphicsUnit]::Pixel)

    $paddedPath = Join-Path $fullOutDir 'padded_source.png'
    $padBmp.Save($paddedPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $metaPath = Join-Path $fullOutDir 'pad_meta.json'
    $meta = [ordered]@{
      source = $padSrcPath
      srcX = $destX
      srcY = $destY
      srcW = $drawW
      srcH = $drawH
      origW = $srcW
      origH = $srcH
      canvasW = $CanvasWidth
      canvasH = $CanvasHeight
      keyColor = $KeyColor
    }
    $meta | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath $metaPath -Encoding UTF8

    $summary.paddedSourcePath = $paddedPath
    $summary.padMetaPath = $metaPath
  } finally {
    if ($padG) { $padG.Dispose() }
    if ($padBmp) { $padBmp.Dispose() }
    if ($srcImg) { $srcImg.Dispose() }
  }
}

$summary | ConvertTo-Json -Depth 4
