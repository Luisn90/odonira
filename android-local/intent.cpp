#include "llama.h"
#include <string>
#include <vector>
static llama_model *m;
static llama_context *ctx;
static std::string loaded;
static int classify(const char *file,const char *phrase){
 if(!m||loaded!=file){
  if(ctx){llama_free(ctx);ctx=nullptr;}
  if(m)llama_model_free(m);
  else llama_backend_init();
  auto mp=llama_model_default_params();mp.n_gpu_layers=0;
  m=llama_model_load_from_file(file,mp);if(!m)return -1;
  loaded=file;
  auto cp=llama_context_default_params();cp.n_ctx=512;cp.n_batch=512;
  cp.n_threads=3;cp.n_threads_batch=3;ctx=llama_init_from_model(m,cp);
 }
 if(!ctx)return -1;
 std::string prompt=std::string("<|im_start|>system\nClassify the Spanish user request. Output one digit only: 0=other, 1=summary of findings, 2=show upper teeth (arriba), 3=show lower teeth (abajo), 4=show all teeth, 5=zoom in, 6=zoom out, 7=help, 8=greeting, 9=last recorded finding.<|im_end|>\n<|im_start|>user\n")+phrase+"<|im_end|>\n<|im_start|>assistant\n";
 auto vocab=llama_model_get_vocab(m);
 std::vector<llama_token> ids(500);
 int n=llama_tokenize(vocab,prompt.data(),prompt.size(),ids.data(),500,false,true);
 if(n<1)return 0;
 llama_kv_cache_clear(ctx);
 if(llama_decode(ctx,llama_batch_get_one(ids.data(),n)))return -1;
 float* logits=llama_get_logits_ith(ctx,-1);
 if(!logits)return -1;
 float best=-1e9,second=best;int choice=0;
 for(int i=0;i<=9;i++){
  char digit='0'+i; llama_token id;
  if(llama_tokenize(vocab,&digit,1,&id,1,false,false)!=1)continue;
  float score=logits[id];
  if(score>best){second=best;best=score;choice=i;}else if(score>second)second=score;
 }
 return best-second>0.6f?choice:0;
}
#ifdef __ANDROID__
#include <jni.h>
extern "C" JNIEXPORT jint JNICALL Java_app_odonira_voice_Main_infer(JNIEnv* e,jobject,jstring file,jstring phrase){
 auto path=e->GetStringUTFChars(file,nullptr),text=e->GetStringUTFChars(phrase,nullptr);
 int result=-1;try{result=classify(path,text);}catch(...){}
 e->ReleaseStringUTFChars(file,path);e->ReleaseStringUTFChars(phrase,text);return result;
}
#else
#include <iostream>
int main(int argc,char** argv){for(int i=2;i<argc;i++)std::cout<<classify(argv[1],argv[i])<<" "<<argv[i]<<std::endl;}
#endif
