<?php
declare(strict_types=1);
require getcwd().'/vendor/autoload.php';
$app=require getcwd().'/bootstrap/app.php';
$app->instance('request', Illuminate\Http\Request::create('/'));
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Models\Service;
use App\Models\Category;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use App\Services\Interfaces\ServiceCatalogServiceInterface;
use App\Services\PublicContentService;
$rows=json_decode(file_get_contents(__DIR__.'/services.json'),true,512,JSON_THROW_ON_ERROR);
if(count($rows)!==40) throw new RuntimeException('Expected 40 menu services');
$normalize=fn(string $name): string => strtolower(preg_replace('/[^a-z0-9]/i','',$name));
$existing=Service::query()->whereNull('branch_id')->get();
$plan=[];
$seen=[];
foreach($rows as $row) {
    if(!Category::query()->where('name',$row['category'])->where('status','published')->exists()) throw new RuntimeException('Missing category '.$row['category']);
    $names=array_map($normalize,[$row['name'],...($row['aliases']??[])]);
    $matches=$existing->filter(fn($service)=>in_array($normalize($service->name),$names,true));
    if($matches->count()>1) throw new RuntimeException('Ambiguous existing match '.$row['name']);
    $service=$matches->first();
    if($service && isset($seen[$service->id])) throw new RuntimeException('Duplicate match');
    if($service) $seen[$service->id]=true;
    $data=['name'=>$row['name'],'category'=>$row['category'],'price'=>$row['price'],'discount_price'=>null,'status'=>'published'];
    if(array_key_exists('duration_minutes',$row)) $data['duration_minutes']=$row['duration_minutes'];
    if(array_key_exists('description',$row)) $data['description']=$row['description'];
    if(!$service) $data+=['duration_minutes'=>null,'gender'=>null,'is_featured'=>false];
    $changed=!$service;
    if($service) foreach($data as $key=>$value) {
        $old=$service->getRawOriginal($key);
        if($old===null || $value===null) { if($old!==$value) $changed=true; }
        elseif((string)$old!==(string)$value && !(is_numeric($old)&&is_numeric($value)&&(float)$old===(float)$value)) $changed=true;
    }
    $action=$service ? ($changed?'update':'unchanged') : 'create';
    $plan[]=['action'=>$action,'service'=>$service,'data'=>$data];
    echo json_encode(['action'=>$action,'name'=>$row['name'],'category'=>$row['category'],'price'=>$row['price'],'existing_id'=>$service?->id]).PHP_EOL;
}
echo json_encode(['summary'=>array_count_values(array_column($plan,'action'))]).PHP_EOL;
if(!in_array('--apply',$argv,true)) exit(0);
$backup=__DIR__.'/before.json';
if(file_exists($backup)) throw new RuntimeException('Backup already exists; refusing a repeated apply');
$actor=User::query()->where('role','super_admin')->where('is_active',true)->firstOrFail();
file_put_contents($backup,json_encode(['services'=>DB::table('services')->get(),'categories'=>DB::table('categories')->get(),'branch_service_settings'=>DB::table('branch_service_settings')->get()],JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR));
chmod($backup,0600);
$catalog=$app->make(ServiceCatalogServiceInterface::class);
$manifest=DB::transaction(function() use($plan,$catalog,$actor) {
    $results=[];
    foreach($plan as $entry) {
        $service=$entry['service'];
        if($service && Service::query()->whereKey($service->id)->lockForUpdate()->firstOrFail()->updated_at != $service->updated_at) throw new RuntimeException('Concurrent service edit; retry after review');
        if($entry['action']==='create') $service=$catalog->create($entry['data'],null,$actor);
        elseif($entry['action']==='update') $service=$catalog->update($service->uuid,$entry['data'],null,$actor);
        $service=$service->fresh();
        if((float)$service->price!==(float)$entry['data']['price'] || $service->discount_price!==null || $service->status->value!=='published' || $service->branch_id!==null) throw new RuntimeException('Verification failed '.$service->name);
        $results[]=['uuid'=>$service->uuid,'name'=>$service->name,'category'=>$service->category,'price'=>(float)$service->price,'action'=>$entry['action']];
    }
    return $results;
});
PublicContentService::forgetServicesCache();
file_put_contents(__DIR__.'/applied.json',json_encode($manifest,JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR));
chmod(__DIR__.'/applied.json',0600);
echo 'APPLIED_AND_VERIFIED '.count($manifest).' menu services'.PHP_EOL;
