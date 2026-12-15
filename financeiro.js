// Painel financeiro do Bolso Rico (visual Royal Charcoal aprovado).
// Salva os dados do usuário logado em public.moneytrack_dados (Supabase).
"use strict";
const cores=['#ec4899','#a855f7','#facc15','#3b82f6','#f97316','#06b6d4','#e11d48','#84cc16','#8b5cf6','#14b8a6','#f59e0b','#6366f1','#d946ef'];
let dados={salario:0,limite:0,despesas:[],compras:[],nome:'',foto:''};
const $=id=>document.getElementById(id);
const fmt=v=>(Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Máscara monetária centavo por centavo: digitar 123456 vira R$ 1.234,56 */
function centsOf(el){return parseInt(String(el.value).replace(/\D/g,'').slice(0,11),10)||0}
function maskMoney(el){const c=centsOf(el);el.value=c?fmt(c/100):'';return c/100}
document.querySelectorAll('.money').forEach(el=>{
  el.addEventListener('input',()=>{maskMoney(el);if(el.id==='valorCompra')calc()});
  el.addEventListener('focus',()=>{if(!centsOf(el))el.value=''});
});
const moneyVal=id=>centsOf($(id))/100;
/* Centavos exatos: 100 em 3x vira 33,34 + 33,33 + 33,33 (soma = 100) */
function valorParcela(valor,qtd,i){const total=Math.round(valor*100),base=Math.floor(total/qtd),resto=total-base*qtd;return (base+(i<resto?1:0))/100}
function somaParcelas(c,cond){return c.pagasArr.reduce((s,paga,i)=>s+((!cond||cond(paga,i))?valorParcela(c.valor,c.qtd,i):0),0)}

for(let i=1;i<=12;i++)$('qtd').innerHTML+='<option'+(i===5?' selected':'')+'>'+i+'</option>';
function atualizarJaPagas(){
  const q=+$('qtd').value||1;
  const atual=Math.min(q,Math.max(0,parseInt($('jaPagas').value,10)||0));
  $('jaPagas').innerHTML=Array.from({length:q+1},(_,i)=>'<option'+(i===atual?' selected':'')+'>'+i+'</option>').join('');
}
atualizarJaPagas();
const hojeCal=new Date();let calAno=hojeCal.getFullYear(),calMes=hojeCal.getMonth();
const isoCal=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
$('dataPrimeira').value=isoCal(hojeCal);
function renderCal(){
  const primeiro=new Date(calAno,calMes,1),inicio=primeiro.getDay();
  const tituloCal=primeiro.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});$('calTitulo').textContent=tituloCal.charAt(0).toUpperCase()+tituloCal.slice(1);
  const escolhida=new Date($('dataPrimeira').value+'T12:00:00');
  $('calEscolhida').textContent=escolhida.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
  $('calCampoTxt').textContent=escolhida.toLocaleDateString('pt-BR');
  let h=['D','S','T','Q','Q','S','S'].map(d=>'<div class="calDow">'+d+'</div>').join('');
  const diasMes=new Date(calAno,calMes+1,0).getDate(),celulas=Math.ceil((inicio+diasMes)/7)*7;
  for(let i=0;i<celulas;i++){
    const d=new Date(calAno,calMes,1-inicio+i),iso=isoCal(d);
    h+='<button type="button" class="calDay'+(d.getMonth()!==calMes?' out':'')+(iso===isoCal(new Date())?' today':'')+(iso===$('dataPrimeira').value?' sel':'')+'" data-dia="'+iso+'" aria-label="'+d.toLocaleDateString('pt-BR')+'">'+d.getDate()+'</button>';
  }
  $('calDias').innerHTML=h;
}
$('calPrev').addEventListener('click',()=>{calMes--;if(calMes<0){calMes=11;calAno--}renderCal()});
$('calNext').addEventListener('click',()=>{calMes++;if(calMes>11){calMes=0;calAno++}renderCal()});
function fecharCal(){$('calendario').classList.add('hide');$('calCampo').setAttribute('aria-expanded','false')}
function posicionarCal(){
  const cal=$('calendario');if(cal.classList.contains('hide'))return;
  cal.classList.remove('up');cal.style.left='0px';
  const campo=$('calCampo').getBoundingClientRect();
  const alt=cal.offsetHeight,larg=cal.offsetWidth;
  const abaixo=window.innerHeight-campo.bottom-110;
  const acima=campo.top-10;
  if(alt+8>abaixo&&acima>abaixo)cal.classList.add('up');
  let desloc=0;
  if(campo.left+larg>window.innerWidth-8)desloc=window.innerWidth-8-(campo.left+larg);
  if(campo.left+desloc<8)desloc=8-campo.left;
  cal.style.left=desloc+'px';
}
function abrirCal(){
  const d=new Date($('dataPrimeira').value+'T12:00:00');calAno=d.getFullYear();calMes=d.getMonth();renderCal();
  $('calendario').classList.remove('hide');$('calCampo').setAttribute('aria-expanded','true');
  posicionarCal();
}
window.addEventListener('resize',posicionarCal);
$('calCampo').addEventListener('click',()=>{$('calendario').classList.contains('hide')?abrirCal():fecharCal()});
document.addEventListener('click',e=>{if(!$('calendario').classList.contains('hide')&&!$('calWrap').contains(e.target))fecharCal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')fecharCal()});
$('calDias').addEventListener('click',e=>{
  const b=e.target.closest('[data-dia]');if(!b)return;
  $('dataPrimeira').value=b.dataset.dia;
  const d=new Date(b.dataset.dia+'T12:00:00');calAno=d.getFullYear();calMes=d.getMonth();
  renderCal();calc();fecharCal();
});
renderCal();

function dataParcela(base,i){
  const d=new Date((base||new Date().toISOString().slice(0,10))+'T12:00:00');
  const dia=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+i);
  const ultimo=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  d.setDate(Math.min(dia,ultimo));return d;
}
function calc(){
  const v=moneyVal('valorCompra'),q=+$('qtd').value,jp=parseInt($('jaPagas').value,10)||0;
  $('cada').value=v?fmt(valorParcela(v,q,0)):'';
  $('previa').innerHTML=v?Array.from({length:q},(_,i)=>
    '<div class="parc"><span>'+(i+1)+'/'+q+' - '+dataParcela($('dataPrimeira').value,i).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})+(i<jp?' - <span class="green">já paga</span>':'')+'</span><b>'+fmt(valorParcela(v,q,i))+'</b></div>').join(''):'';
}
$('qtd').addEventListener('change',()=>{atualizarJaPagas();calc();});
$('jaPagas').addEventListener('change',calc);


$('btnSalvarBase').addEventListener('click',()=>{
  dados.salario=moneyVal('salario');dados.limite=moneyVal('limite');render();
});
$('btnAddCompra').addEventListener('click',()=>{
  const nome=$('nomeCompra').value.trim(),valor=moneyVal('valorCompra'),qtd=+$('qtd').value;
  if(!nome||!valor){alert('Preencha o nome e o valor da compra.');return}
  const pagas=Math.min(qtd,Math.max(0,parseInt($('jaPagas').value,10)||0));
  dados.compras.push({nome,valor,qtd,data:$('dataPrimeira').value,exibida:Math.min(pagas,qtd-1),
    pagasArr:Array.from({length:qtd},(_,i)=>i<pagas)});
  $('nomeCompra').value='';$('valorCompra').value='';$('jaPagas').value=0;calc();render();
});
$('btnAddDespesa').addEventListener('click',()=>{
  const nome=$('nomeDespesa').value.trim(),valor=moneyVal('valorDespesa');
  if(!nome||!valor){alert('Preencha o nome e o valor da despesa.');return}
  dados.despesas.push({nome,valor,paga:false});
  $('nomeDespesa').value='';$('valorDespesa').value='';render();
});

[['salario','btnSalvarBase'],['limite','btnSalvarBase'],['nomeCompra','btnAddCompra'],['valorCompra','btnAddCompra'],['nomeDespesa','btnAddDespesa'],['valorDespesa','btnAddDespesa']].forEach(([campo,botao])=>{
  $(campo).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$(botao).click()}});
});

/* Confirmação de exclusão dentro do app, com o nome do item.
   Não usar confirm() nativo: na prévia do celular ele não abre e
   retorna cancelado, então o botão de excluir parecia morto. */
let exclusaoPendente=null;
function pedirExclusao(tipo,i){
  const item=tipo==='compra'?dados.compras[i]:dados.despesas[i];
  if(!item)return;
  exclusaoPendente={tipo,i};
  $('confirmTitulo').textContent=tipo==='compra'?'Excluir produto?':'Excluir despesa?';
  $('confirmTexto').textContent='Excluir '+(tipo==='compra'?'a compra':'a despesa')+' "'+item.nome+'"? Não dá para desfazer.';
  $('confirmFundo').classList.remove('hide');
  $('confirmCancelar').focus();
}
function fecharConfirmacao(){
  exclusaoPendente=null;
  $('confirmFundo').classList.add('hide');
}
$('confirmCancelar').addEventListener('click',fecharConfirmacao);
$('confirmFundo').addEventListener('click',e=>{if(e.target===$('confirmFundo'))fecharConfirmacao()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&exclusaoPendente)fecharConfirmacao()});
$('confirmExcluir').addEventListener('click',()=>{
  if(!exclusaoPendente)return;
  const {tipo,i}=exclusaoPendente;
  if(tipo==='compra')dados.compras.splice(i,1);else dados.despesas.splice(i,1);
  fecharConfirmacao();
  render();
});

/* Ações da lista por delegação: excluir/pagar/desfazer sempre funcionam */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-acao]');if(!b)return;
  const i=+b.dataset.i;
  if(b.dataset.acao==='excluirCompra'){pedirExclusao('compra',i);return}
  if(b.dataset.acao==='excluirDespesa'){pedirExclusao('despesa',i);return}
  if(b.dataset.acao==='pagarDespesa')dados.despesas[i].paga=!dados.despesas[i].paga;
  if(b.dataset.acao==='pagarParcela'){const c=dados.compras[i];c.pagasArr[+b.dataset.p]=true;c.exibida=+b.dataset.p}
  if(b.dataset.acao==='adiantarParcela'){const c=dados.compras[i];c.exibida=+b.dataset.p}
  render();
});

/* Navegação só pelas abas de baixo: uma tela por vez. Previsão fica no Início. */
function mostrar(id){
  ['inicio','despesas','parcelas','perfil'].forEach(x=>$(x).classList.toggle('hide',x!==id));
  document.querySelectorAll('[data-nav]').forEach(t=>{t.classList.toggle('on',t.dataset.nav===id);if(t.dataset.nav===id)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current')});
  window.scrollTo(0,0);
}
document.querySelectorAll('[data-nav]').forEach(t=>t.addEventListener('click',()=>mostrar(t.dataset.nav)));

/* Perfil: nome digitável e foto com lápis */
$('nomeCliente').addEventListener('input',e=>{
  dados.nome=e.target.value;
  salvarAgendado();
  $('olaNome').textContent=dados.nome.trim()?('Olá, '+dados.nome.trim()):'Organize sua vida financeira';
  $('perfilNomeDisplay').textContent=dados.nome.trim()||'Seu nome';
  if(!dados.foto){const ini=(dados.nome.trim()[0]||'B').toUpperCase();
    $('fotoPerfil').textContent=ini;$('avatarAba').textContent=ini;$('avatarTopo').textContent=ini}
});
$('btnFoto').addEventListener('click',()=>$('inputFoto').click());
function inicialPerfil(){return (dados.nome.trim()[0]||'B').toUpperCase()}
function mostrarInicial(){
  dados.foto='';
  ['fotoPerfil','avatarAba','avatarTopo'].forEach(id=>{$(id).textContent=inicialPerfil()});
}
function aplicarFoto(url){
  /* Só troca depois de confirmar que a imagem carrega: sem ícone quebrado */
  return new Promise(resolve=>{
    const teste=new Image();
    teste.onload=()=>{
      dados.foto=url;
      ['fotoPerfil','avatarAba','avatarTopo'].forEach(id=>{
        const el=$(id);el.textContent='';
        const im=document.createElement('img');
        im.alt='Foto de perfil';
        im.onerror=mostrarInicial;
        im.src=url;
        el.appendChild(im);
      });
      resolve(true);
    };
    teste.onerror=()=>resolve(false);
    teste.src=url;
  });
}
async function recortarFoto(fonte,largura,altura){
  const lado=Math.min(largura,altura);
  if(!lado)throw new Error('sem dimensões');
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#4C4E51';ctx.fillRect(0,0,256,256);
  ctx.drawImage(fonte,(largura-lado)/2,(altura-lado)/2,lado,lado,0,0,256,256);
  const url=c.toDataURL('image/jpeg',0.85);
  if(!url||url.indexOf('data:image/jpeg')!==0||url.length<100)throw new Error('canvas vazio');
  return url;
}
$('inputFoto').addEventListener('change',async e=>{
  const f=e.target.files&&e.target.files[0];
  e.target.value=''; /* permite escolher a mesma foto de novo */
  if(!f)return;
  try{
    let url='';
    /* Caminho preferido no iPhone: createImageBitmap já respeita a orientação da foto */
    if(window.createImageBitmap){
      try{
        const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});
        url=await recortarFoto(bmp,bmp.width,bmp.height);
        if(bmp.close)bmp.close();
      }catch(err){url=''}
    }
    if(!url){
      /* Reserva: FileReader (data URL) em vez de object URL, mais confiável no Safari local */
      const dataUrl=await new Promise((resolve,reject)=>{
        const r=new FileReader();
        r.onload=()=>resolve(String(r.result||''));
        r.onerror=()=>reject(new Error('leitura'));
        r.readAsDataURL(f);
      });
      try{
        const img=await new Promise((resolve,reject)=>{
          const im=new Image();
          im.onload=()=>resolve(im);
          im.onerror=()=>reject(new Error('decode'));
          im.src=dataUrl;
        });
        url=await recortarFoto(img,img.naturalWidth||img.width,img.naturalHeight||img.height);
      }catch(err){
        /* Se o recorte falhar mas a foto original for exibível, usa ela direto */
        if(/^data:image\/(jpeg|png|webp|gif);/.test(dataUrl))url=dataUrl;
        else throw err;
      }
    }
    if(!(await aplicarFoto(url)))throw new Error('não carregou');
    salvarAgendado();
  }catch(err){
    mostrarInicial();
    alert('Não consegui usar essa foto. Tente outra foto da galeria.');
  }
});

function donut(el,itens,total,resto){
  /* itens: [{valor,cor}] resto verde completa 100% */
  if(total<=0){el.style.background='#47484C';return}
  let acc=0;const partes=[];
  itens.forEach(it=>{const p=Math.min(100-acc,it.valor/total*100);
    if(p>0){partes.push(it.cor+' '+acc+'% '+(acc+p)+'%');acc+=p}});
  if(acc<100)partes.push('#22c55e '+acc+'% 100%');
  el.style.background='conic-gradient('+partes.join(',')+')';
}

function render(){
  salvarAgendado();
  const desp=dados.despesas.reduce((s,d)=>s+d.valor,0);
  const saldo=dados.salario-desp;
  $('vSalario').textContent=fmt(dados.salario);
  $('vDespesas').textContent=fmt(desp);
  $('vSaldo').textContent=fmt(saldo);
  $('vSaldo').className='value '+(saldo<0?'red':'green');
  $('centroSalario').textContent=fmt(saldo);
  donut($('donutSalario'),dados.despesas.map((d,i)=>({valor:d.valor,cor:cores[i%cores.length]})),dados.salario);
  $('legSalario').innerHTML=
    dados.despesas.map((d,i)=>'<span class="dot" style="background:'+cores[i%cores.length]+'"></span>'+esc(d.nome)+' - '+fmt(d.valor)+'<br>').join('')+
    '<span class="dot" style="background:'+(saldo<0?'#f87171':'#22c55e')+'"></span>'+(saldo<0?'Saldo negativo':'Saldo restante')+' - '+fmt(saldo);

  const usado=dados.compras.reduce((s,c)=>s+c.valor,0);
  const disp=dados.limite-usado;
  const pago=dados.compras.reduce((s,c)=>s+somaParcelas(c,paga=>paga),0);
  const totalParcelas=dados.compras.reduce((s,c)=>s+c.qtd,0);
  const parcelasPagas=dados.compras.reduce((s,c)=>s+c.pagasArr.filter(Boolean).length,0);
  $('perfilSaldo').textContent=fmt(saldo);
  $('perfilCredito').textContent=fmt(disp);
  $('perfilParcelas').textContent=parcelasPagas+'/'+totalParcelas;
  $('perfilSalario').textContent=fmt(dados.salario);
  $('perfilLimite').textContent=fmt(dados.limite);
  $('perfilDespesas').textContent=fmt(desp);
  $('perfilCompras').textContent=dados.compras.length;
  $('subCredito').textContent='Crédito utilizado: '+fmt(usado)+' de '+fmt(dados.limite)+(disp<0?' — limite estourado em '+fmt(-disp):'');
  $('centroCredito').textContent=fmt(disp);
  donut($('donutCredito'),dados.compras.map((c,i)=>({valor:c.valor,cor:cores[i%cores.length]})),usado+Math.max(0,disp));
  $('legCredito').innerHTML=
    dados.compras.map((c,i)=>'<span class="dot" style="background:'+cores[i%cores.length]+'"></span>'+esc(c.nome)+' - '+fmt(c.valor)+'<br>').join('')+
    '<span class="dot" style="background:'+(disp<0?'#f87171':'#22c55e')+'"></span>Disponível - '+fmt(disp)+'<br><span class="dot" style="background:transparent"></span>Total já pago - '+fmt(pago);

  /* Parcelas: aparece só a parcela exibida de cada compra. Pagar marca
     ela como Paga e continua nela, sem pular para a próxima. Quem avança
     é o botão Adiantar, que traz a próxima parcela pendente para a tela
     para pagar antes do vencimento. */
  $('listaCompras').innerHTML=dados.compras.length?dados.compras.map((c,ci)=>{
    const pagas=c.pagasArr.filter(Boolean).length;
    let pi=(typeof c.exibida==='number')?c.exibida:c.pagasArr.findIndex(paga=>!paga);
    if(pi<0)pi=c.qtd-1;
    pi=Math.max(0,Math.min(pi,c.qtd-1));
    const hojeSemHora=new Date();hojeSemHora.setHours(0,0,0,0);
    const venc=dataParcela(c.data,pi);
    const vencTxt=venc.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
    let atual;
    if(c.pagasArr[pi]){
      /* Parcela paga continua na tela, marcada como Paga */
      atual='<div class="parc"><span><b>'+(pi+1)+'ª parcela - <span class=\"naoQuebra\">'+fmt(valorParcela(c.valor,c.qtd,pi))+'</span></b><br><small>'+
        vencTxt+' - <span class="green">Paga</span></small></span><b class="green">✓ Paga</b></div>';
      const pj=c.pagasArr.findIndex((paga,idx)=>idx>pi&&!paga);
      if(pj>=0){
        const vencProxima=dataParcela(c.data,pj);
        atual+='<div class="parc"><span><b>Próxima: '+(pj+1)+'ª parcela - <span class=\"naoQuebra\">'+fmt(valorParcela(c.valor,c.qtd,pj))+'</span></b><br><small>Vence em '+
          vencProxima.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})+' - adiantar para pagar antes do vencimento</small></span>'+
          '<button type="button" class="advance" data-acao="adiantarParcela" data-i="'+ci+'" data-p="'+pj+'">Adiantar '+(pj+1)+'ª parcela</button></div>';
      }else if(pagas>=c.qtd){
        atual+='<div class="parc"><span><b>Tudo pago</b><br><small>Compra quitada</small></span><b class="green">'+fmt(c.valor)+'</b></div>';
      }
    }else{
      atual='<div class="parc"><span><b>'+(pi+1)+'ª parcela - <span class=\"naoQuebra\">'+fmt(valorParcela(c.valor,c.qtd,pi))+'</span></b><br><small>'+
        vencTxt+' - '+(venc<hojeSemHora?'<span class="red">Vencida</span>':'Pendente')+'</small></span>'+
        '<button type="button" class="pay" data-acao="pagarParcela" data-i="'+ci+'" data-p="'+pi+'">Pagar parcela</button></div>';
    }
    return '<div class="card prod" style="border-left-color:'+cores[ci%cores.length]+'"><b>'+esc(c.nome)+'</b>'+
    '<div class="sub" style="margin:6px 0">Valor da compra: '+fmt(c.valor)+'<br>'+pagas+' de '+c.qtd+(c.qtd===1?' parcela paga':' parcelas pagas')+' - '+((c.qtd-pagas)===0?'tudo pago':(c.qtd-pagas)===1?'falta 1':'faltam '+(c.qtd-pagas))+'</div>'+
    '<div class="bar"><i style="width:'+(pagas/c.qtd*100)+'%"></i></div>'+
    '<div class="sub">Já pago: '+fmt(somaParcelas(c,paga=>paga))+' - Falta pagar: '+fmt(somaParcelas(c,paga=>!paga))+'</div>'+
    atual+
    '<button type="button" class="del" data-acao="excluirCompra" data-i="'+ci+'">Excluir produto</button></div>';
  }).join(''):'<div class="card">Nenhum parcelamento cadastrado</div>';

  $('listaDespesas').innerHTML=dados.despesas.length?dados.despesas.map((d,i)=>
    '<div class="card" style="border-left:5px solid '+cores[i%cores.length]+'"><b>'+esc(d.nome)+'</b><br>'+fmt(d.valor)+'<br><small>'+(d.paga?'Paga':'Pendente')+'</small>'+
    '<div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="'+(d.paga?'undo':'pay')+'" style="flex:1" data-acao="pagarDespesa" data-i="'+i+'">'+(d.paga?'Desfazer':'Pagar')+'</button>'+
    '<button type="button" class="del" style="margin:0;flex:1" data-acao="excluirDespesa" data-i="'+i+'">Excluir</button></div></div>').join('')
    :'<div class="card">Nenhuma despesa cadastrada</div>';

  /* Previsão: quanto gastou no mês atual */
  const hoje=new Date(),mes=hoje.getMonth(),ano=hoje.getFullYear();
  let parcelasMes=0,parcelasPagasMes=0;
  dados.compras.forEach(c=>c.pagasArr.forEach((paga,pi)=>{
    const d=dataParcela(c.data,pi);
    if(d.getMonth()===mes&&d.getFullYear()===ano){
      parcelasMes+=valorParcela(c.valor,c.qtd,pi);if(paga)parcelasPagasMes+=valorParcela(c.valor,c.qtd,pi);
    }}));
  const gastoMes=desp+parcelasMes;
  const nomeMes=hoje.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  const saldoPrevisto=dados.salario-gastoMes;
  $('listaPrevisao').innerHTML=
    '<div class="prevMes"><span>Mês</span><b>'+nomeMes.charAt(0).toUpperCase()+nomeMes.slice(1)+'</b></div>'+
    '<div class="prevGrid">'+
    '<div class="prevLinha"><span>Despesas do mês</span><b>'+fmt(desp)+'</b></div>'+
    '<div class="prevLinha"><span>Parcelas que vencem no mês</span><b>'+fmt(parcelasMes)+'</b></div>'+
    '<div class="prevLinha"><span>Parcelas do mês já pagas</span><b>'+fmt(parcelasPagasMes)+'</b></div>'+
    '<div class="prevLinha"><span>Salário</span><b>'+fmt(dados.salario)+'</b></div>'+
    '</div>'+
    '<div class="prevTotais">'+
    '<div class="prevTotal"><span>Total gasto no mês</span><b>'+fmt(gastoMes)+'</b></div>'+
    '<div class="prevSaldo'+(saldoPrevisto<0?' neg':'')+'"><span>Saldo previsto</span><b>'+fmt(saldoPrevisto)+'</b></div>'+
    '</div>';

  /* Próximas parcelas a vencer: fila na ordem de cadastro das compras,
     só a próxima parcela pendente de cada compra (1ª compra primeiro,
     2ª compra em segundo, 3ª em terceiro, e assim por diante) */
  const pendentes=[];
  dados.compras.forEach((c,ci)=>{
    const pi=c.pagasArr.findIndex(paga=>!paga);
    if(pi<0)return;
    pendentes.push({nome:c.nome,pi,qtd:c.qtd,data:dataParcela(c.data,pi),valor:valorParcela(c.valor,c.qtd,pi),cor:cores[ci%cores.length]});
  });
  const totalProximas=pendentes.reduce((s,x)=>s+x.valor,0);
  const hojeSemHora=new Date(ano,mes,hoje.getDate());
  $('listaProximas').innerHTML=pendentes.length?
    pendentes.map(x=>'<div class="parc"><span><span class="dot" style="background:'+x.cor+'"></span><b>'+esc(x.nome)+'</b> - '+(x.pi+1)+'/'+x.qtd+'<br><small>'+
      x.data.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})+(x.data<hojeSemHora?' - <span class="red">Vencida</span>':'')+'</small></span><b>'+fmt(x.valor)+'</b></div>').join('')+
    '<div class="parc"><span><b>Total das próximas parcelas</b></span><b>'+fmt(totalProximas)+'</b></div>'
    :'<div class="parc"><span>Nenhuma parcela pendente</span><b>'+fmt(0)+'</b></div>';
}
document.querySelectorAll('input,select').forEach(el=>el.addEventListener('focus',()=>{if(window.innerWidth<700)setTimeout(()=>el.scrollIntoView({block:'center',behavior:'smooth'}),250)}));

/* ===== Dados salvos por usuário no Supabase (public.moneytrack_dados) =====
   O formato gravado mantém os campos do oficial anterior (salario.valor,
   limiteCredito, despesas com status, parcelas com paidInstallments,
   perfil nome/foto, entradas e saidas preservadas), então nenhum dado
   salvo antes se perde e voltar atrás continua funcionando. */
let usuarioAtual=null,carregado=false,aplicando=false,salvandoTimer=null,erroSalvarAvisado=false;
let extras={entradas:[],saidas:[],salarioExtra:{}};
const novoId=()=>window.crypto&&crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
function serializar(){
  return {
    versao:2,
    salario:Object.assign({},extras.salarioExtra,{valor:dados.salario}),
    limiteCredito:dados.limite,
    despesas:dados.despesas.map(d=>({id:(d._extra&&d._extra.id)||novoId(),descricao:d.nome,valor:d.valor,
      status:d.paga?'pago':'pendente',vencimento:(d._extra&&d._extra.vencimento)||'',categoria:(d._extra&&d._extra.categoria)||''})),
    parcelas:dados.compras.map(c=>({id:(c._extra&&c._extra.id)||novoId(),produto:c.nome,valorTotal:c.valor,
      quantidade:c.qtd,primeiroVencimento:c.data,parcelasPagas:c.pagasArr.filter(Boolean).length,
      paidInstallments:c.pagasArr.slice(),exibida:c.exibida,cor:(c._extra&&c._extra.cor)||''})),
    perfil:{nome:dados.nome,foto:dados.foto},
    entradas:extras.entradas,
    saidas:extras.saidas
  };
}
function aplicarDados(bruto,usuario){
  aplicando=true;
  const b=(bruto&&typeof bruto==='object')?bruto:{};
  extras.entradas=Array.isArray(b.entradas)?b.entradas:[];
  extras.saidas=Array.isArray(b.saidas)?b.saidas:[];
  extras.salarioExtra={};
  if(b.salario&&typeof b.salario==='object'){
    ['diaPagamento','primeiroPagamento','descricao'].forEach(k=>{if(b.salario[k]!=null)extras.salarioExtra[k]=b.salario[k]});
  }
  dados.salario=Number(b.salario&&typeof b.salario==='object'?b.salario.valor:b.salario)||0;
  dados.limite=Number(b.limiteCredito!=null?b.limiteCredito:b.limite)||0;
  dados.despesas=(Array.isArray(b.despesas)?b.despesas:[]).map(d=>({
    nome:String(d.nome||d.descricao||''),valor:Number(d.valor)||0,
    paga:d.paga!=null?Boolean(d.paga):d.status==='pago',
    _extra:{id:d.id||'',vencimento:d.vencimento||'',categoria:d.categoria||''}}));
  const comprasBrutas=Array.isArray(b.compras)?b.compras:(Array.isArray(b.parcelas)?b.parcelas:[]);
  dados.compras=comprasBrutas.map(c=>{
    const qtd=Math.max(1,Math.min(12,Number(c.qtd||c.quantidade)||1));
    let pagasArr;
    if(Array.isArray(c.pagasArr))pagasArr=Array.from({length:qtd},(_,i)=>Boolean(c.pagasArr[i]));
    else if(Array.isArray(c.paidInstallments))pagasArr=Array.from({length:qtd},(_,i)=>Boolean(c.paidInstallments[i]));
    else{const p=Math.min(qtd,Math.max(0,Number(c.parcelasPagas)||0));pagasArr=Array.from({length:qtd},(_,i)=>i<p)}
    const primeiraPendente=pagasArr.findIndex(p=>!p);
    let exibida=Number(c.exibida);
    if(!Number.isFinite(exibida)||exibida<0||exibida>=qtd)exibida=primeiraPendente>=0?primeiraPendente:qtd-1;
    return {nome:String(c.nome||c.produto||''),valor:Number(c.valor!=null?c.valor:c.valorTotal)||0,qtd,
      data:String(c.data||c.primeiroVencimento||isoCal(new Date())),exibida,pagasArr,
      _extra:{id:c.id||'',cor:c.cor||c.color||''}};
  });
  const nomeMeta=(usuario&&usuario.user_metadata&&(usuario.user_metadata.full_name||usuario.user_metadata.name))||'';
  dados.nome=String((b.perfil&&b.perfil.nome)||b.nome||nomeMeta||'');
  const foto=String((b.perfil&&b.perfil.foto)||b.foto||'');
  dados.foto=/^(data:image\/|https:\/\/)/.test(foto)?foto:'';
  $('salario').value=dados.salario?fmt(dados.salario):'';
  $('limite').value=dados.limite?fmt(dados.limite):'';
  $('nomeCliente').value=dados.nome;
  $('nomeCliente').dispatchEvent(new Event('input',{bubbles:true}));
  if(dados.foto)aplicarFoto(dados.foto).then(ok=>{if(!ok)mostrarInicial()});
  else mostrarInicial();
  render();
  aplicando=false;
}
async function carregarDados(usuario){
  usuarioAtual=usuario;carregado=false;
  const supabase=window.bolsoSupabase;
  if(!supabase||!usuario)return;
  const {data,error}=await supabase.from('moneytrack_dados').select('dados').eq('user_id',usuario.id).maybeSingle();
  if(error){
    console.error('Erro ao carregar dados:',error);
    alert('Não foi possível carregar seus dados. Recarregue a página antes de cadastrar algo, para não perder informações.');
    return;
  }
  aplicarDados(data?data.dados:null,usuario);
  carregado=true;
}
function limparDados(){
  usuarioAtual=null;carregado=false;
  dados={salario:0,limite:0,despesas:[],compras:[],nome:'',foto:''};
  extras={entradas:[],saidas:[],salarioExtra:{}};
  aplicando=true;
  $('salario').value='';$('limite').value='';$('nomeCliente').value='';
  $('nomeCliente').dispatchEvent(new Event('input',{bubbles:true}));
  mostrarInicial();render();
  aplicando=false;
}
async function salvarAgora(){
  const supabase=window.bolsoSupabase;
  if(!supabase||!usuarioAtual||!carregado)return;
  const {error}=await supabase.from('moneytrack_dados').upsert({
    user_id:usuarioAtual.id,dados:serializar(),updated_at:new Date().toISOString()});
  if(error){
    console.error('Erro ao salvar dados:',error);
    if(!erroSalvarAvisado){erroSalvarAvisado=true;alert('Não foi possível salvar agora. Confira sua internet e tente de novo.')}
  }else erroSalvarAvisado=false;
}
function salvarAgendado(){
  if(!usuarioAtual||!carregado||aplicando)return;
  clearTimeout(salvandoTimer);
  salvandoTimer=setTimeout(salvarAgora,400);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&salvandoTimer){clearTimeout(salvandoTimer);salvarAgora()}});
window.BolsoPainel={carregarDados,limparDados,mostrar};

render();
document.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('gesturestart',e=>e.preventDefault());
