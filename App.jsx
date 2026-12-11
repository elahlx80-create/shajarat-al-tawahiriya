import React, { useEffect, useMemo, useState } from 'react';
import { supabase, isConfigured } from './supabase';
import { Search, GitBranch, Users, BookOpen, ShieldCheck, Plus, Menu, X, ChevronDown, LockKeyhole, Send, LogIn, LogOut, RefreshCw } from 'lucide-react';

const starter = [
  { id:'root-1', full_name:'الطاهر', father_id:null, branch_name:'الأصل العائلي', status:'approved', note:'اسم تأسيسي مدخل كرواية عائلية أولية' },
  { id:'root-2', full_name:'عبد الجواد', father_id:'root-1', branch_name:'الطواهرية', status:'approved' },
  { id:'root-3', full_name:'مسعود', father_id:'root-2', branch_name:'الطواهرية', status:'approved' },
  { id:'root-4', full_name:'حسن', father_id:'root-3', branch_name:'الطواهرية والكحيلات', status:'approved', note:'نقطة التقاء بحسب إفادة الأسرة' },
  { id:'root-5', full_name:'ميلاد', father_id:'root-4', branch_name:'الطواهرية', status:'approved' },
  { id:'root-6', full_name:'الهاشمي', father_id:'root-5', branch_name:'الطواهرية', status:'approved' },
  { id:'root-7', full_name:'عبد الغفار', father_id:'root-6', branch_name:'الطواهرية', status:'approved', note:'بيانات قدمها صاحب الطلب؛ تحتاج مراجعة قبل النشر الرسمي' }
];

function App() {
  const [members,setMembers] = useState(starter);
  const [tab,setTab] = useState('tree');
  const [query,setQuery] = useState('');
  const [loading,setLoading] = useState(false);
  const [configured] = useState(isConfigured);
  const [requestOpen,setRequestOpen] = useState(false);
  const [adminOpen,setAdminOpen] = useState(false);
  const [session,setSession] = useState(null);
  const [isAdmin,setIsAdmin] = useState(false);
  const [requests,setRequests] = useState([]);
  const [form,setForm] = useState({full_name:'',father_name:'',branch_name:'',details:''});
  const [login,setLogin] = useState({email:'',password:''});
  const [notice,setNotice] = useState('');

  async function loadMembers() {
    if (!supabase) return;
    setLoading(true);
    const {data,error} = await supabase.from('family_members').select('id,full_name,father_id,branch_name,verification_status,notes').eq('verification_status','approved').order('full_name');
    if (!error && data?.length) setMembers(data.map(x=>({...x,status:x.verification_status,note:x.notes})));
    setLoading(false);
  }
  async function checkAdmin(user) {
    if (!supabase || !user) { setIsAdmin(false); return; }
    const {data} = await supabase.from('family_admins').select('user_id').eq('user_id',user.id).maybeSingle();
    setIsAdmin(Boolean(data));
  }
  useEffect(()=>{
    if (!supabase) return;
    loadMembers();
    supabase.auth.getSession().then(({data})=>{setSession(data.session); checkAdmin(data.session?.user);});
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s)=>{setSession(s); checkAdmin(s?.user);});
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{ if(isAdmin && tab==='admin') loadRequests(); },[isAdmin,tab]);
  async function loadRequests(){
    if(!supabase || !isAdmin) return;
    const {data} = await supabase.from('family_submissions').select('*').eq('status','pending').order('created_at',{ascending:false});
    setRequests(data||[]);
  }
  const filtered = useMemo(()=>members.filter(m=>(m.full_name||'').includes(query)||(m.branch_name||'').includes(query)),[members,query]);
  const childrenOf = id => members.filter(m=>m.father_id===id);
  async function submitRequest(e){
    e.preventDefault();
    if(!supabase){setNotice('اربط قاعدة Supabase أولاً لتفعيل استقبال الطلبات.');return;}
    const {error}=await supabase.from('family_submissions').insert({...form,status:'pending'});
    setNotice(error ? 'تعذر إرسال الطلب: '+error.message : 'تم إرسال طلبك، وسيظهر بعد مراجعة المدير واعتماده.');
    if(!error){setForm({full_name:'',father_name:'',branch_name:'',details:''});setRequestOpen(false);}
  }
  async function signIn(e){
    e.preventDefault();
    const {error}=await supabase.auth.signInWithPassword(login);
    setNotice(error ? 'تعذر تسجيل الدخول: '+error.message : 'تم تسجيل الدخول.');
  }
  async function approveRequest(r){
    const {error}=await supabase.from('family_members').insert({full_name:r.full_name,father_name:r.father_name,branch_name:r.branch_name,notes:r.details,verification_status:'approved'});
    if(!error) await supabase.from('family_submissions').update({status:'approved',reviewed_at:new Date().toISOString()}).eq('id',r.id);
    else setNotice('تعذر الاعتماد: '+error.message);
    await loadRequests(); await loadMembers();
  }
  async function rejectRequest(r){
    await supabase.from('family_submissions').update({status:'rejected',reviewed_at:new Date().toISOString()}).eq('id',r.id);
    await loadRequests();
  }
  async function signOut(){await supabase.auth.signOut();setIsAdmin(false);setTab('tree');}
  function Person({person,depth=0}){
    return <div className="person-wrap" style={{'--depth':depth}}>
      <div className="person-card">
        <div className="avatar">{(person.full_name||'?').slice(0,1)}</div>
        <div className="person-info"><b>{person.full_name}</b><small>{person.branch_name||'فرع غير محدد'}</small></div>
        <span className="verified">قيد التوثيق</span>
      </div>
      {childrenOf(person.id).length>0 && <div className="children">{childrenOf(person.id).map(c=><Person key={c.id} person={c} depth={depth+1}/>)}</div>}
    </div>
  }
  const roots=filtered.filter(m=>!m.father_id || !members.some(p=>p.id===m.father_id));
  return <div className="app">
    <header className="topbar"><div className="brand"><div className="brand-mark">ش</div><div><strong>شجرة عائلة الطواهرية</strong><small>AL-TAWAHIRIYA FAMILY TREE</small></div></div>
      <nav><button className={tab==='tree'?'active':''} onClick={()=>setTab('tree')}><GitBranch size={17}/> شجرة النسب</button><button className={tab==='branches'?'active':''} onClick={()=>setTab('branches')}><Users size={17}/> الفروع</button><button className={tab==='archive'?'active':''} onClick={()=>setTab('archive')}><BookOpen size={17}/> الأرشيف</button></nav>
      <div className="top-actions">{isAdmin?<><button className="outline" onClick={()=>setTab('admin')}><ShieldCheck size={16}/> لوحة المدير</button><button className="outline" onClick={signOut}><LogOut size={16}/> خروج المدير</button></>:<button className="outline" onClick={()=>setAdminOpen(true)}><LockKeyhole size={16}/> دخول المدير</button>}<button className="gold-btn" onClick={()=>setRequestOpen(true)}><Plus size={17}/> طلب إضافة</button></div>
    </header>
    <main>
      <section className="hero"><div className="hero-copy"><span className="eyebrow">تراث • نسب • صلة رحم</span><h1>جذورنا تجمعنا،<br/><em>وتاريخنا يوحّدنا</em></h1><p>منصة عائلية لحفظ شجرة النسب وتوثيق الفروع والذكريات، مع مراجعة واعتماد كل إضافة من إدارة المنظومة.</p><div className="hero-buttons"><button className="gold-btn" onClick={()=>setTab('tree')}>استكشف شجرة العائلة <GitBranch size={17}/></button><button className="light-link" onClick={()=>setRequestOpen(true)}>ساهم في توثيق النسب <ChevronDown size={17}/></button></div></div><div className="hero-seal"><div className="seal-inner"><GitBranch size={54}/><span>الطواهرية</span><small>سيدي الصيد • ترهونة</small></div></div></section>
      <section className="stats"><div><Users/><b>{members.length}</b><span>أسماء مدخلة مبدئياً</span></div><div><GitBranch/><b>كل الفروع</b><span>نطاق قبيلة المزاوغة</span></div><div><ShieldCheck/><b>مراجعة إدارية</b><span>لا اعتماد دون مراجعة</span></div></section>
      {notice&&<div className="notice">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
      <section className="content">
        <div className="section-head"><div><span className="eyebrow">اكتشف امتداد العائلة</span><h2>{tab==='tree'?'شجرة النسب':tab==='branches'?'فروع المزاوغة':'الأرشيف العائلي'}</h2></div><div className="search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن اسم أو فرع..."/></div></div>
        {tab==='tree'&&<><div className="tree-note"><ShieldCheck size={18}/> الأسماء المعروضة حالياً بيانات تأسيسية أولية، وتحتاج مراجعة موثقة قبل اعتمادها نهائياً.</div><div className="tree-canvas">{loading?<p>جارٍ تحميل الشجرة...</p>:roots.map(p=><Person key={p.id} person={p}/>)}</div></>}
        {tab==='branches'&&<div className="branch-grid">{['الرواشدية','الرقاقصة','السيايدة','الجديان','الشهوبيات','القريرات'].map((b,i)=><article className="branch-card" key={b}><span>0{i+1}</span><h3>{b}</h3><p>فرع من الفروع المذكورة في الروايات القبلية المنشورة. التفاصيل والأسر التابعة تُضاف بعد التحقق.</p><small>قيد استكمال البيانات</small></article>)}</div>}
        {tab==='archive'&&<div className="empty"><BookOpen size={38}/><h3>الأرشيف التاريخي</h3><p>سيُخصص لحفظ الصور القديمة والوثائق والمشجرات والروايات العائلية بعد رفعها ومراجعتها.</p></div>}
      </section>
      {isAdmin&&tab==='admin'&&<section className="admin-panel"><h2>طلبات الإضافة المعلقة</h2>{requests.length===0?<p>لا توجد طلبات معلقة.</p>:requests.map(r=><article className="request" key={r.id}><b>{r.full_name}</b><p>الأب: {r.father_name} • الفرع: {r.branch_name}</p><p>{r.details}</p><button className="gold-btn" onClick={()=>approveRequest(r)}>اعتماد وإضافة</button> <button className="outline" onClick={()=>rejectRequest(r)}>رفض</button></article>)}</section>}
    </main>
    <footer><div className="brand"><div className="brand-mark">ش</div><strong>شجرة عائلة الطواهرية</strong></div><span>سيدي الصيد – ترهونة – ليبيا</span><small>المعلومات التاريخية تُنشر مع بيان مصدرها ودرجة توثيقها.</small></footer>
    {requestOpen&&<div className="modal-backdrop" onClick={()=>setRequestOpen(false)}><form className="modal" onSubmit={submitRequest} onClick={e=>e.stopPropagation()}><button type="button" className="close" onClick={()=>setRequestOpen(false)}><X/></button><h2>طلب إضافة فرد إلى الشجرة</h2><p>سيُراجع المدير الطلب قبل نشره.</p><label>الاسم الكامل<input required value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label><label>اسم الأب<input required value={form.father_name} onChange={e=>setForm({...form,father_name:e.target.value})}/></label><label>الفرع / العائلة<input value={form.branch_name} onChange={e=>setForm({...form,branch_name:e.target.value})} placeholder="مثلاً: الطواهرية"/></label><label>تفاصيل أو مصدر المعلومة<textarea value={form.details} onChange={e=>setForm({...form,details:e.target.value})}/></label><button className="gold-btn full" type="submit"><Send size={17}/> إرسال للمراجعة</button></form></div>}
    {adminOpen&&<div className="modal-backdrop" onClick={()=>setAdminOpen(false)}><form className="modal" onSubmit={signIn} onClick={e=>e.stopPropagation()}><button type="button" className="close" onClick={()=>setAdminOpen(false)}><X/></button><h2>دخول إدارة المنظومة</h2><p>الدخول متاح لحسابات الإدارة المعتمدة فقط.</p>{!configured?<div className="notice">يجب إعداد مفاتيح Supabase أولاً داخل ملف البيئة.</div>:<><label>البريد الإلكتروني<input type="email" required value={login.email} onChange={e=>setLogin({...login,email:e.target.value})}/></label><label>كلمة المرور<input type="password" required value={login.password} onChange={e=>setLogin({...login,password:e.target.value})}/></label><button className="gold-btn full"><LogIn size={17}/> تسجيل الدخول</button></>}</form></div>}
    {!configured&&<div className="setup-banner"><RefreshCw size={17}/> نسخة واجهة أولية: اربط Supabase لتفعيل قاعدة البيانات وتسجيل الدخول والطلبات.</div>}
  </div>
}
export default App;