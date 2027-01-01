#include "whisper.h"
#include <vector>
#include <string>
static whisper_context *w;
static std::string transcribe(const char* path,short* pcm,int n){
 if(!w){
  auto cfg=whisper_context_default_params();cfg.use_gpu=false;
  w=whisper_init_from_file_with_params(path,cfg);
 }
 if(!w)return "!model";
 std::vector<float> x(n);
 for(int i=0;i<n;++i)x[i]=pcm[i]/32768.f;
 auto p=whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
 p.language="es";p.n_threads=3;p.no_context=true;p.single_segment=true;
 p.translate=false;p.no_timestamps=true;p.print_progress=false;p.print_realtime=false;
 p.temperature_inc=0;p.greedy.best_of=1;p.suppress_blank=true;
 p.audio_ctx=0;
 p.initial_prompt="Consulta dental con Nira.";
 if(whisper_full(w,p,x.data(),n)||whisper_full_n_segments(w)<1)return "";
 if(whisper_full_get_segment_no_speech_prob(w,0)>.75f)return "";
 float sum=0;int k=0;
 for(int i=0;i<whisper_full_n_tokens(w,0);i++){
  if(whisper_full_get_token_id(w,0,i)>=whisper_token_eot(w))continue;
  sum+=whisper_full_get_token_p(w,0,i);k++;
 }
 return k&&sum/k>.55f?whisper_full_get_segment_text(w,0):"";
}
#ifdef __ANDROID__
#include <jni.h>
extern "C" JNIEXPORT jstring JNICALL Java_app_odonira_voice_Main_hear(JNIEnv* e,jobject,jstring file,jshortArray a,jint n){
 auto path=e->GetStringUTFChars(file,nullptr);auto pcm=e->GetShortArrayElements(a,nullptr);
 std::string t;
 try{t=transcribe(path,pcm,n);}catch(...){t="!model";}
 e->ReleaseShortArrayElements(a,pcm,JNI_ABORT);e->ReleaseStringUTFChars(file,path);
 return e->NewStringUTF(t.c_str());
}
#else
#include <fstream>
#include <iostream>
int main(int argc,char** argv){for(int i=2;i<argc;i++){
 std::vector<short>x(240000);std::ifstream f(argv[i],std::ios::binary);
 f.read((char*)x.data()+6400,440000);std::cout<<transcribe(argv[1],x.data(),f.gcount()/2+12800)<<std::endl;
}}
#endif
