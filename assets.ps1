$ErrorActionPreference='Stop'
$headers=@{'User-Agent'='SagradaVisit/2.0'}
$root=Join-Path $PSScriptRoot 'public/materials'
New-Item -ItemType Directory -Force "$root" | Out-Null
function Save-VisitFile($spec,$name){
  $path=Join-Path $root $name
  if(!(Test-Path $path)){Invoke-WebRequest $spec.url -Headers $headers -OutFile $path -MaximumRetryCount 2}
  if((Get-FileHash $path -Algorithm MD5).Hash -ne $spec.md5){throw "Check $path"}
}
foreach($id in 'sandstone_blocks_08','marble_01','grey_plaster_03','marble_rock_02','rusty_metal_02','rosewood_veneer_02','asphalt_01','grass_path_2','bark_platanus','palm_tree_bark','old_sandstone_02','sandstone_blocks_04','large_sandstone_blocks','granite_tile_04','forest_leaves_04','rock_face_03','qwantani_afternoon_puresky'){
  $a=Invoke-RestMethod "https://api.polyhaven.com/files/$id" -Headers $headers
  if($a.hdri){
    Save-VisitFile $a.hdri.'2k'.hdr 'sky.hdr'
  }else{
    $size=if($id -in "marble_rock_02","rosewood_veneer_02","sandstone_blocks_04","bark_platanus","old_sandstone_02"){"2k"}else{"1k"}
    foreach($map in 'Diffuse','nor_gl','Rough'){
      Save-VisitFile $a.$map.$size.jpg "$id-$map.jpg"
    }
  }
}
