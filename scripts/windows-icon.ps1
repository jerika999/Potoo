# Generate Windows shell sizes and the portable editor's tab image locally.
# Run with PowerShell on Windows. The PNG master stays unchanged.
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot
$build = Join-Path $src 'build'
New-Item -Path $build -ItemType Directory -Force | Out-Null
$ico = Join-Path $build 'Potoo.ico'
Add-Type -AssemblyName System.Drawing
$png=[System.Drawing.Image]::FromFile((Join-Path $src 'Art\icon.png'))
try{
 $sizes=@(16,24,32,48,64,128,256)
 $frames=[Collections.Generic.List[byte[]]]::new()
 foreach($s in $sizes){
  $bitmap=[Drawing.Bitmap]::new($s,$s)
  $g=[Drawing.Graphics]::FromImage($bitmap)
  $ms=[IO.MemoryStream]::new()
  try{
   $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
   $g.DrawImage($png,0,0,$s,$s)
   $bitmap.Save($ms,[Drawing.Imaging.ImageFormat]::Png)
   $frames.Add($ms.ToArray())
  }finally{$ms.Dispose();$g.Dispose();$bitmap.Dispose()}
 }
}finally{$png.Dispose()}
$stream=[IO.File]::Open($ico,[IO.FileMode]::Create,[IO.FileAccess]::Write)
$writer=[IO.BinaryWriter]::new($stream)
try{
 $writer.Write([uint16]0);$writer.Write([uint16]1);$writer.Write([uint16]$sizes.Count)
 $offset=6+16*$sizes.Count
 for($i=0;$i -lt $sizes.Count;$i++){
  $size=[byte]($sizes[$i]%256);$writer.Write($size);$writer.Write($size);$writer.Write([uint16]0)
  $writer.Write([uint16]1);$writer.Write([uint16]32);$writer.Write([uint32]$frames[$i].Length);$writer.Write([uint32]$offset)
  $offset+=$frames[$i].Length
 }
 foreach($frame in $frames){$writer.Write([byte[]]$frame)}
}finally{$writer.Dispose();$stream.Dispose()}
$probe=[Drawing.Icon]::new($ico,48,48)
try{if($probe.Width -ne 48){throw 'Invalid icon'}}finally{$probe.Dispose()}
[IO.File]::WriteAllBytes((Join-Path $src 'Art/icon-64.png'),$frames[$sizes.IndexOf(64)])
