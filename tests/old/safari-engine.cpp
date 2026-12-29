#include <cstdio>
#include <string>
#include <fstream>
#include <sstream>
typedef const void* V; typedef void* C;
extern "C" { C JSGlobalContextCreate(void*); V JSStringCreateWithUTF8CString(const char*); V JSEvaluateScript(C,V,C,V,int,V*); V JSValueToStringCopy(C,V,V*); size_t JSStringGetUTF8CString(V,char*,size_t); C JSContextGetGlobalObject(C); C JSObjectMakeFunctionWithCallback(C,V,V(*)(C,C,C,size_t,const V[],V*)); void JSObjectSetProperty(C,C,V,V,unsigned,V*); V JSValueMakeUndefined(C);}
static std::string S(C c,V v){V s=JSValueToStringCopy(c,v,nullptr);if(!s)return"?";static char b[1<<20];JSStringGetUTF8CString(s,b,sizeof b);return b;}
static V print(C c,C,C,size_t n,const V a[],V*){for(size_t i=0;i<n;i++)printf("%s ",S(c,a[i]).c_str());puts("");return JSValueMakeUndefined(c);}
int main(int n,char**a){C c=JSGlobalContextCreate(nullptr);JSObjectSetProperty(c,JSContextGetGlobalObject(c),JSStringCreateWithUTF8CString("print"),JSObjectMakeFunctionWithCallback(c,JSStringCreateWithUTF8CString("print"),print),0,nullptr);
 int bad=0;for(int i=1;i<n;i++){std::ifstream f(a[i]);std::stringstream s;s<<f.rdbuf();V e=nullptr;JSEvaluateScript(c,JSStringCreateWithUTF8CString(s.str().c_str()),nullptr,JSStringCreateWithUTF8CString(a[i]),1,&e);if(e){printf("%s: %s\n",a[i],S(c,e).c_str());bad=1;}}fflush(stdout);_Exit(bad);}
