package app.odonira.local;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.media.*;
import java.util.concurrent.*;
import java.io.*;
import org.json.*;
import org.vosk.Model;
import org.vosk.Recognizer;

public class Main extends Activity {
 WebView page;
 final ExecutorService worker=Executors.newSingleThreadExecutor();
 Model model;
 volatile int generation;
 int request;
 boolean asking,foreground;
 static final String ORIGIN="https://appassets.androidplatform.net/";
 public void onCreate(Bundle b){
  super.onCreate(b);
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
   @JavascriptInterface public void start(int id){runOnUiThread(()->{request=id;begin();});}
   @JavascriptInterface public void stop(){runOnUiThread(()->{request=0;generation++;});}
  },"OfflineNira");
  page.loadUrl(ORIGIN+"index.html");
 }
 protected void onResume(){super.onResume();foreground=true;if(request!=0&&!asking)begin();}
 protected void onPause(){foreground=false;generation++;super.onPause();}
 protected void onDestroy(){generation++;page.destroy();worker.execute(()->{if(model!=null)model.close();});worker.shutdown();super.onDestroy();}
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
   if(model==null){copy("es042");model=new Model(new File(getFilesDir(),"es042").getPath());}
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
    short[] samples=new short[1600];String previous="";
    while(token==generation){
     int n=mic.read(samples,0,samples.length);if(n<=0)throw new IOException();
     if(rec.acceptWaveForm(samples,n)){
      previous="";emit(token,id,"final",rec.getResult());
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
