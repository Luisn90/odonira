package app.odonira.voice;
import android.app.Activity;
import android.speech.tts.*;
import android.os.Bundle;
import android.webkit.*;
import android.media.*;
import java.util.concurrent.*;
import java.io.*;
import org.json.*;
import org.vosk.Model;
import org.vosk.Recognizer;

public class Main extends Activity {
 final ExecutorService brain=Executors.newSingleThreadExecutor();
 static final Object lock=new Object();
 private native String hear(String file,short[] pcm,int size);
 private native int infer(String file,String text);
 TextToSpeech speaker;
 boolean offlineVoice;
 volatile long suppressUntil;
 volatile boolean lite;
 void prepareVoice(){
  speaker=new TextToSpeech(this,status->runOnUiThread(()->{
   if(isDestroyed()||status!=TextToSpeech.SUCCESS||speaker.getVoices()==null)return;
   Voice chosen=null;
   for(Voice v:speaker.getVoices()){
    if(!v.getLocale().getLanguage().equals("es")||v.isNetworkConnectionRequired()||
     (v.getFeatures()!=null&&v.getFeatures().contains("notInstalled")))continue;
    chosen=v;if(v.getLocale().getCountry().equals("US"))break;
   }
   if(chosen==null)return;
   offlineVoice=speaker.setVoice(chosen)==TextToSpeech.SUCCESS;
   speaker.setOnUtteranceProgressListener(new UtteranceProgressListener(){
    public void onStart(String s){}
    public void onDone(String s){suppressUntil=android.os.SystemClock.elapsedRealtime()+300;}
    public void onError(String s){onDone(s);}
   });
  }));
 }
 void say(String words){
  if(!foreground||!offlineVoice||request==0||isDestroyed())return;
  suppressUntil=android.os.SystemClock.elapsedRealtime()+13000;
  if(speaker.speak(words,TextToSpeech.QUEUE_FLUSH,null,"nira")==TextToSpeech.ERROR)suppressUntil=0;
 }
 void notice(String t){runOnUiThread(()->{
  if(!isDestroyed())android.widget.Toast.makeText(this,t,android.widget.Toast.LENGTH_LONG).show();
 });}
 void chooseModel(){
  if(!foreground)return;
  if(new File(getFilesDir(),"large.gguf").exists()){
   notice(lite?"Ampliación instalada. Modo ligero activo por rendimiento.":"Ampliación instalada y activa.");return;
  }
  new android.app.AlertDialog.Builder(this).setTitle("Ampliar Nira")
   .setMessage("Opcional. Selecciona el archivo Qwen2.5 1.5B Instruct Q4_K_M (.gguf) descargado previamente. Se verificará la copia antes de activarla. Necesitas 1,2 GB libres.")
   .setNegativeButton("Cancelar",null).setPositiveButton("Elegir archivo",(d,i)->{
    android.content.Intent intent=new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT);
    intent.addCategory(android.content.Intent.CATEGORY_OPENABLE);intent.setType("*/*");
    try{startActivityForResult(intent,42);}catch(Exception failed){notice("No se encontró un selector de archivos.");}
   }).show();
 }
 protected void onActivityResult(int code,int status,android.content.Intent data){
  super.onActivityResult(code,status,data);
  if(code!=42||status!=RESULT_OK||data==null||data.getData()==null)return;
  notice("Verificando la ampliación. Espera antes de dictar.");
  brain.execute(()->{
   File tmp=new File(getFilesDir(),"large.tmp");
   try{
    java.security.MessageDigest md=java.security.MessageDigest.getInstance("SHA-256");
    long size=0;
    try(InputStream in=getContentResolver().openInputStream(data.getData());FileOutputStream out=new FileOutputStream(tmp)){
     byte[] buf=new byte[131072];int n;
     while((n=in.read(buf))>0){size+=n;if(size>1117320736L)throw new IOException();md.update(buf,0,n);out.write(buf,0,n);}
    }
    String hash=new java.math.BigInteger(1,md.digest()).toString(16);
    if(!hash.equals("6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e")||!tmp.renameTo(new File(getFilesDir(),"large.gguf")))throw new IOException();
    lite=false;notice("Ampliación de Nira instalada.");
   }catch(Exception e){tmp.delete();notice("Revisa el archivo y el espacio disponible. Continúas en modo ligero.");}
  });
 }
 void think(int token,int id,int turn,String text){
  int value=0;
  try{
   if(token!=generation)return;
   String name=(lite||!new File(getFilesDir(),"large.gguf").exists())?"small.gguf":"large.gguf";
   if(name.equals("small.gguf"))copy(name);
   long t=android.os.SystemClock.elapsedRealtime();
   synchronized(lock){if(token!=generation)return;value=infer(new File(getFilesDir(),name).getPath(),text);}
   if(name.equals("large.gguf")&&(value<0||android.os.SystemClock.elapsedRealtime()-t>5500))lite=true;
  }catch(Exception|LinkageError bad){lite=true;}
  emit(token,id,"intent",turn+":"+value);
 }
 void process(int token,int id,String json,short[] audio){
  if(token!=generation)return;
  try{
   JSONObject result=new JSONObject(json);
   String text=result.optString("text");
   JSONArray words=result.optJSONArray("result");
   if(words==null||words.length()==0)return;
   boolean reliable=!text.contains("[unk]");
   for(int i=0;i<words.length();i++){
    JSONObject word=words.getJSONObject(i);
    if(word.optDouble("conf",0)<(word.optString("word").equals("y")?.5:.75))reliable=false;
   }
   if(reliable){emit(token,id,"final",json);return;}
   emit(token,id,"partial","Interpretando la frase…");
   String phrase;
   synchronized(lock){
    if(token!=generation)return;
    phrase=hear(new File(getFilesDir(),"tiny.bin").getPath(),audio,audio.length);
   }
   emit(token,id,"phrase",phrase.trim());
  }catch(Exception|LinkageError bad){emit(token,id,"phrase","");}
 }
 WebView page;
 final ExecutorService worker=Executors.newSingleThreadExecutor();
 Model model;
 volatile int generation;
 int request;
 boolean asking,foreground;
 static final String ORIGIN="https://appassets.androidplatform.net/";
 public void onCreate(Bundle b){
  super.onCreate(b);
  prepareVoice();
  android.app.ActivityManager.MemoryInfo info=new android.app.ActivityManager.MemoryInfo();
  ((android.app.ActivityManager)getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(info);
  lite=info.totalMem<5100000000L||info.availMem<1600000000L||getFilesDir().getUsableSpace()<1800000000L;
  page=new WebView(this);
  setContentView(page);
  page.setOnApplyWindowInsetsListener((v,i)->{
   v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;
  });
  WebSettings s=page.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);s.setAllowContentAccess(false);
  page.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
   public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    String path=r.getUrl().getPath();
    String name=path==null||path.isEmpty()?"":path.substring(1);
    if(r.getUrl().toString().startsWith(ORIGIN)&&name.matches("[a-zA-Z0-9._-]+")){
     String type=name.endsWith(".mjs")?"application/javascript":name.endsWith(".css")?"text/css":name.endsWith(".png")?"image/png":name.endsWith(".ttf")?"font/ttf":"text/html";
     try{return new WebResourceResponse(type,"UTF-8",getAssets().open("web/"+name));}catch(IOException ignored){}
    }
    return new WebResourceResponse("text/plain","UTF-8",null);
   }
  });
  page.addJavascriptInterface(new Object(){
   @JavascriptInterface public void expand(){runOnUiThread(()->chooseModel());}
   @JavascriptInterface public void speak(String words){if(words.length()<230)runOnUiThread(()->say(words));}
   @JavascriptInterface public void ask(int turn,String text){if(text.length()<=300)runOnUiThread(()->{
    if(!foreground||request==0||isDestroyed())return;
    int token=generation,id=request;
    brain.execute(()->think(token,id,turn,text));
   });}
   @JavascriptInterface public void start(int id){runOnUiThread(()->{request=id;begin();});}
   @JavascriptInterface public void stop(){runOnUiThread(()->{request=0;generation++;speaker.stop();suppressUntil=0;});}
  },"OfflineNira");
  page.loadUrl(ORIGIN+"index.html");
 }
 protected void onResume(){super.onResume();foreground=true;if(request!=0&&!asking)begin();}
 protected void onPause(){foreground=false;generation++;speaker.stop();suppressUntil=0;super.onPause();}
 protected void onDestroy(){generation++;brain.shutdownNow();speaker.shutdown();page.destroy();worker.execute(()->{if(model!=null)model.close();});worker.shutdown();super.onDestroy();}
 public void onRequestPermissionsResult(int code,String[] p,int[] result){
  asking=false;if(request==0)return;
  if(result.length==0||result[0]!=0)emit(generation,request,"error","Permite el micrófono en Ajustes de Android.");
  else begin();
 }
 void begin(){
  if(!foreground||asking||isDestroyed())return;
  if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)!=0){
   asking=true;requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},1);return;
  }
  int token=++generation,id=request;
  worker.execute(()->listen(token,id));
 }
 void emit(int token,int id,String type,String value){
  runOnUiThread(()->{
   if(token!=generation||isDestroyed())return;
   if(type.equals("error"))request=0;
   page.evaluateJavascript("window.localEvent?.("+id+",'"+type+"',"+JSONObject.quote(value)+")",null);
  });
 }
 void copy(String path)throws IOException{
  File target=new File(getFilesDir(),path);
  String[] children=getAssets().list(path);
  if(children.length>0){target.mkdirs();for(String child:children)copy(path+"/"+child);return;}
  if(target.exists())return;
  File temp=new File(target+".part");
  try(InputStream in=getAssets().open(path);FileOutputStream out=new FileOutputStream(temp)){
   byte[] buf=new byte[65536];int n;while((n=in.read(buf))>0)out.write(buf,0,n);
  }
  if(!temp.renameTo(target))throw new IOException();
 }
 void listen(int token,int id){
  AudioRecord mic=null;
  try{
   if(model==null){System.loadLibrary("voice");System.loadLibrary("intent");copy("tiny.bin");copy("es042");model=new Model(new File(getFilesDir(),"es042").getPath());}
   if(token!=generation)return;
   JSONArray grammar=new JSONArray();
   try(BufferedReader br=new BufferedReader(new InputStreamReader(getAssets().open("grammar.txt"),"UTF-8"))){
    String line;while((line=br.readLine())!=null)grammar.put(line);
   }
   try(Recognizer rec=new Recognizer(model,16000f,grammar.toString())){
    rec.setWords(true);
    int mono=AudioFormat.CHANNEL_IN_MONO,pcm=AudioFormat.ENCODING_PCM_16BIT;
    mic=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,16000,mono,pcm,Math.max(32768,AudioRecord.getMinBufferSize(16000,mono,pcm)));
    if(token!=generation)return;
    mic.startRecording();
    if(mic.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IOException();
    emit(token,id,"active","");
    short[] segment=new short[16*16000];int used=0;boolean echo=false;short[] samples=new short[1600];String previous="";
    while(token==generation){
     int n=mic.read(samples,0,samples.length);if(n<=0)throw new IOException();
     if(android.os.SystemClock.elapsedRealtime()<suppressUntil){
      if(!echo){rec.reset();echo=true;used=0;previous="";}continue;
     }
     echo=false;
     if(used+n>segment.length){
      System.arraycopy(segment,used-160000,segment,0,160000);used=160000;
     }
     System.arraycopy(samples,0,segment,used,n);used+=n;
     if(rec.acceptWaveForm(samples,n)){
      previous="";
      String json=rec.getResult();
      short[] frame=java.util.Arrays.copyOf(segment,used);used=0;
      brain.execute(()->process(token,id,json,frame));
     }else{
      String partial=new JSONObject(rec.getPartialResult()).optString("partial");
      if(!partial.equals(previous)){previous=partial;emit(token,id,"partial",partial);}
     }
    }
   }
  }catch(Exception|LinkageError e){emit(token,id,"error",model==null?"Error de modelo local. Revisa el espacio libre.":"No se pudo iniciar el dictado local. Revisa el micrófono.");}
  finally{if(mic!=null)mic.release();}
 }
}
