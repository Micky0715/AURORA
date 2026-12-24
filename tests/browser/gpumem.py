"""Windows GPU counters. Only pairs matching the fresh browser's reported GPU process are retained."""
from ctypes import *
from ctypes.wintypes import DWORD,LPCWSTR,HANDLE
pdh=windll.pdh
class PDHVALUE(Union):
 _fields_=[('i64',c_longlong),('fp',c_double)]
class Value(Structure):
 _fields_=[('status',DWORD),('u',PDHVALUE)]
class Item(Structure):
 _fields_=[('name',LPCWSTR),('value',Value)]
def get(pid):
 q=HANDLE()
 assert pdh.PdhOpenQueryW(None,0,byref(q))==0
 try:
  queries=[]
  for label in ['Dedicated Usage','Shared Usage']:
   ctr=HANDLE()
   err=pdh.PdhAddEnglishCounterW(q,r'\GPU Process Memory(*)'+'\\'+label,0,byref(ctr))
   assert not err,hex(err&0xffffffff)
   queries.append((label,ctr))
  assert not pdh.PdhCollectQueryData(q)
  output={}
  for label,ctr in queries:
   length=DWORD(0);n=DWORD(0)
   pdh.PdhGetFormattedCounterArrayW(ctr,0x400,byref(length),byref(n),None)
   assert length.value>0
   data=create_string_buffer(length.value)
   assert not pdh.PdhGetFormattedCounterArrayW(ctr,0x400,byref(length),byref(n),data)
   items=cast(data,POINTER(Item))
   values=[items[i].value.u.i64 for i in range(n.value) if items[i].name.startswith('pid_'+str(pid)+'_') and items[i].value.status in (0,1)]
   output[label]=sum(values) if values else None
  return output
 finally:pdh.PdhCloseQuery(q)
