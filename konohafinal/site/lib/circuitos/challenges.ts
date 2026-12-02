import {type Bit,type Circuit,type Gate,type Node,type Wire,simulate,combinations} from './engine';
export type Challenge={title:string;rank:string;xp:number;goal:string;goalCue:string;hint:string;lesson:string;available:Gate[];ins:string[];outs:string[];expected:(v:Record<string,Bit>)=>Bit[]};
const add=(v:Record<string,Bit>,p:string)=>[3,2,1,0].reduce((n,i)=>n*2+v[p+i],0);
export const challenges:Challenge[]=[
 {title:'O Alarme do Gabinete',rank:'Academia',xp:100,goal:'Faça o alarme F ligar apenas quando A = 1 (temperatura alta) e B = 0 (refrigeração desligada).',goalCue:'Comece invertendo B com a porta NOT.',hint:'Inverta B antes de combinar as condições.',lesson:'A negação permite testar a ausência de uma condição.',available:['AND','NOT'],ins:['A','B'],outs:['F'],expected:v=>[(v.A & (1-v.B)) as Bit]},
 {title:'O Seletor Condicional',rank:'Genin',xp:150,goal:'Use as entradas A e B para acender ATIVO quando pelo menos uma delas for 1 e DIFERENTE quando uma for 1 e a outra for 0.',goalCue:'OR detecta pelo menos um 1. XOR detecta entradas diferentes.',hint:'Uma porta detecta pelo menos um sinal; outra detecta sinais diferentes.',lesson:'OR e XOR analisam sinais distintos; este circuito não é um multiplexador.',available:['OR','XOR'],ins:['A','B'],outs:['ATIVO','DIFERENTE'],expected:v=>[(v.A|v.B) as Bit,(v.A^v.B) as Bit]},
 {title:'A Primeira Soma',rank:'Chunin',xp:250,goal:'Monte um circuito que some as entradas A e B. Na saída S, mostre o dígito da direita. Na saída C, mostre o vai um. Por exemplo, 1 + 1 dá 10 em binário: mostre 0 em S e 1 em C.',goalCue:'Use XOR para S e AND para C.',hint:'A XOR calcula a soma; a AND detecta o transporte.',lesson:'Uma soma binária de 1 + 1 resulta em 10₂ = 2₁₀.',available:['XOR','AND'],ins:['A','B'],outs:['S','C'],expected:v=>[(v.A^v.B) as Bit,(v.A&v.B) as Bit]},
 {title:'O Núcleo Aritmético',rank:'Jonin',xp:400,goal:'Some os números de quatro bits A e B com quatro somadores completos (FULL). Ligue a soma de cada par de bits à saída correspondente, de S0 a S3. O último “vai um” vai para C.',goalCue:'Comece pelo par A0 e B0 com Cin = 0. Ligue o “vai um” de cada somador ao Cin do próximo.',hint:'P = A XOR B; S = P XOR Cin; Cout = (A AND B) OR (P AND Cin).',lesson:'O carry se propaga entre colunas. 0111 + 0101 = 01100.',available:['AND','OR','XOR','FULL'],ins:['A3','A2','A1','A0','B3','B2','B1','B0'],outs:['C','S3','S2','S1','S0'],expected:v=>{const n=add(v,'A')+add(v,'B');return [4,3,2,1,0].map(i=>((n>>i)&1) as Bit)}}
];
export function blank(level:number):Circuit {const ch=challenges[level];return {nodes:[...ch.ins.map((id,i):Node=>({id,name:id,kind:'input',value:0,x:20,y:20+i*75})),...(level===3?[{id:'ZERO',name:'Cin = 0',kind:'input' as const,value:0 as Bit,x:20,y:620}]:[]),...ch.outs.map((id,i):Node=>({id,name:id,kind:'output',x:970,y:30+i*95}))],wires:[]}}
export function check(c:Circuit,level:number){const ch=challenges[level];const base=simulate(c);if(base.status!=='valid')return {ok:false,message:base.errors.join('; ')};if(c.nodes.some(n=>n.kind!=='input'&&n.kind!=='output'&&!ch.available.includes(n.kind)))return {ok:false,message:'Porta não permitida'};if(ch.ins.some(id=>!c.nodes.some(n=>n.id===id&&n.kind==='input'))||ch.outs.some(id=>!c.nodes.some(n=>n.id===id&&n.kind==='output')))return {ok:false,message:'Terminais da missão ausentes'};if(level===3&&!c.nodes.some(n=>n.id==='ZERO'&&n.kind==='input'&&n.value===0))return {ok:false,message:'Cin inicial deve ser zero'};const rows=combinations(ch.ins);for(const row of rows){const r=simulate(c,{...row,ZERO:0});if(r.status!=='valid'||ch.expected(row).some((v,i)=>r.values[ch.outs[i]]?.[0]!==v))return {ok:false,message:`Falha em ${ch.ins.map(id=>`${id}=${row[id]}`).join(', ')}`};}return {ok:true,message:`${rows.length} combinações verificadas com sucesso.`}}
export function example(level:number):Circuit{const c=blank(level);let i=0;const gate=(kind:Gate,x:number,y:number)=>{const id=`g${i++}`;c.nodes.push({id,kind,name:kind,x,y});return id};const w=(from:string,to:string,pin=0,port=0)=>c.wires.push({id:`w${c.wires.length}`,from,to,pin,port});if(level===0){const n=gate('NOT',240,140),a=gate('AND',520,60);w('B',n);w('A',a);w(n,a,1);w(a,'F')}else if(level<3){const a=gate(level===1?'OR':'XOR',380,20),b=gate(level===1?'XOR':'AND',380,160);for(const g of [a,b]){w('A',g);w('B',g,1)}w(a,challenges[level].outs[0]);w(b,challenges[level].outs[1])}else{let previous='ZERO';for(let j=0;j<4;j++){const g=gate('FULL',190+j*180,75+j*100);w(`A${j}`,g);w(`B${j}`,g,1);w(previous,g,2,j===0?0:1);w(g,`S${j}`);previous=g}w(previous,'C',0,1)}return c}

export function gateExample(kind:Gate):Circuit {const names=kind==='NOT'?['A']:kind==='FULL'?['A','B','Cin']:['A','B'];const nodes:Node[]=names.map((id,i)=>({id,name:id,kind:'input',value:0,x:30,y:40+i*100}));nodes.push({id:'gate',name:kind,kind,x:380,y:100});const outs=kind==='FULL'?['S','Cout']:['Y'];nodes.push(...outs.map((id,i):Node=>({id,name:id,kind:'output',x:850,y:70+i*110})));const wires:Wire[]=[...names.map((id,i)=>({id:`in${i}`,from:id,port:0,to:'gate',pin:i})),...outs.map((id,i)=>({id:`out${i}`,from:'gate',port:i,to:id,pin:0}))];return {nodes,wires};}

const medalhas = [
  { id: 'chakra-truth', nome: 'Mestre da Tabela-Verdade' },
  { id: 'chakra-engineer', nome: 'Engenheiro de Circuitos' },
  { id: 'chakra-sum', nome: 'Primeira Soma Binária' },
  { id: 'chakra-cpu', nome: 'Arquiteto de CPUs' },
];

export const idFaseCircuito = (indice: number) => `chakra-phase-${indice + 1}`;

export const conquistasCircuito = challenges.map((fase, indice) => ({
  ...medalhas[indice],
  idFase: idFaseCircuito(indice),
  titulo: fase.title,
  descricao: fase.goal,
}));
