
(() => {
  const data = window.FARMSAFE_DATA;
  if (!data) return;
  const regions = data.regions || [];

  const centers = {
    "서울특별시":[37.5665,126.9780],"부산광역시":[35.1796,129.0756],
    "대구광역시":[35.8714,128.6014],"인천광역시":[37.4563,126.7052],
    "광주광역시":[35.1595,126.8526],"대전광역시":[36.3504,127.3845],
    "울산광역시":[35.5384,129.3114],"세종특별자치시":[36.48,127.289],
    "경기도":[37.4138,127.5183],"강원특별자치도":[37.8228,128.1555],
    "강원도":[37.8228,128.1555],"충청북도":[36.8,127.7],
    "충청남도":[36.5184,126.8],"전북특별자치도":[35.7175,127.153],
    "전라북도":[35.7175,127.153],"전라남도":[34.8679,126.991],
    "경상북도":[36.4919,128.8889],"경상남도":[35.4606,128.2132],
    "제주특별자치도":[33.4996,126.5312]
  };
  const shortName = {"서울특별시":"서울","부산광역시":"부산","대구광역시":"대구","인천광역시":"인천","광주광역시":"광주","대전광역시":"대전","울산광역시":"울산","세종특별자치시":"세종","경기도":"경기","강원특별자치도":"강원","강원도":"강원","충청북도":"충북","충청남도":"충남","전북특별자치도":"전북","전라북도":"전북","전라남도":"전남","경상북도":"경북","경상남도":"경남","제주특별자치도":"제주"};
  const fmt=(v,d=0)=>v===null||v===undefined||Number.isNaN(Number(v))?"-":Number(v).toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});
  const color=s=>s<40?"#c5483e":s<60?"#db8b24":s<75?"#d4b934":s<90?"#4d9c71":"#176b45";
  const grade=s=>s<40?"위험":s<60?"주의":s<75?"관심":s<90?"안심":"매우안심";

  const groups={};
  regions.forEach(r=>{if(!r.sido)return;(groups[r.sido]??=[]).push(r)});
  const provinces=Object.entries(groups).map(([province,items])=>{
    const valid=items.filter(x=>Number.isFinite(Number(x.farmsafe_score)));
    const avg=valid.length?valid.reduce((s,x)=>s+Number(x.farmsafe_score),0)/valid.length:null;
    const avgRisk=valid.length?valid.reduce((s,x)=>s+Number(x.risk_score),0)/valid.length:null;
    const facilities=items.reduce((s,x)=>s+Number(x.facility_count||0),0);
    const topRegion=items.filter(x=>Number.isFinite(Number(x.risk_score))).sort((a,b)=>Number(b.risk_score)-Number(a.risk_score))[0];
    return {province,items,avg,avgRisk,facilities,topRegion};
  }).filter(x=>centers[x.province]);

  let selectedProvince=null;
  const map=L.map("riskMap",{center:[36.35,127.85],zoom:7,minZoom:6,maxZoom:10,scrollWheelZoom:false});
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors"}).addTo(map);

  function selectProvince(p){
    selectedProvince=p;
    document.getElementById("mapProvinceName").textContent=p.province;
    document.getElementById("mapProvinceScore").textContent=fmt(p.avg,1);
    document.getElementById("mapProvinceRisk").textContent=fmt(p.avgRisk,1);
    document.getElementById("mapProvinceRegions").textContent=fmt(p.items.length);
    document.getElementById("mapProvinceFacilities").textContent=fmt(p.facilities);
    document.getElementById("mapProvinceTopRegion").textContent=p.topRegion?p.topRegion.sigungu:"-";
  }

  provinces.forEach(p=>{
    const score=Number(p.avg||0);
    const icon=L.divIcon({className:"",html:`<div class="province-marker" style="background:${color(score)}"><span>${shortName[p.province]||p.province}<br>${fmt(score)}</span></div>`,iconSize:[48,48],iconAnchor:[24,24]});
    const marker=L.marker(centers[p.province],{icon}).addTo(map);
    marker.bindTooltip(`<strong>${p.province}</strong><br>FarmSafe ${fmt(score,1)}점 · ${grade(score)}<br>분석지역 ${fmt(p.items.length)}개`,{direction:"top",offset:[0,-20]});
    marker.on("click",()=>selectProvince(p));
  });
  if(provinces.length) selectProvince(provinces.slice().sort((a,b)=>Number(b.avgRisk)-Number(a.avgRisk))[0]);

  document.getElementById("goProvinceDetail")?.addEventListener("click",()=>{
    if(!selectedProvince)return;
    const target=selectedProvince.topRegion||selectedProvince.items[0];
    const select=document.getElementById("regionSelect");
    if(select&&target){select.value=target.region_name;select.dispatchEvent(new Event("change"))}
    document.getElementById("region")?.scrollIntoView({behavior:"smooth"});
  });

  const defs=[["water_stability_score","용수안정성"],["drought_response_score","가뭄대응력"],["facility_safety_score","시설안전성"],["water_quality_score","수질안전성"],["disaster_response_score","재난대응력"]];
  let currentRegion=regions[0]||null;
  let audience="farmer";

  function weakest(r){return defs.map(([key,label])=>({key,label,score:Number(r[key])})).filter(x=>Number.isFinite(x.score)).sort((a,b)=>a.score-b.score)}

  const rec={
    water_stability_score:{
      farmer:[["용수 사용계획 조정","저수율과 최근 감소추이를 확인해 물 사용량이 큰 작업의 시기를 조정하세요."],["대체 수원 확인","관정·양수장 등 대체 수원의 이용 가능성과 수질을 함께 확인하세요."]],
      resident:[["지역 용수상황 확인","지자체와 농어촌공사의 용수 공급 안내를 주기적으로 확인하세요."],["생활용수 절약","용수 부족 단계가 높아지면 비필수 물 사용을 줄이세요."]],
      manager:[["급감 시설 우선점검","최근 7일·30일 저수율 감소폭이 큰 시설을 우선 점검하세요."],["공급 시나리오 점검","대체 수원과 용수 배분 시나리오를 사전에 검토하세요."]]
    },
    drought_response_score:{
      farmer:[["관수 일정 조정","가뭄전망을 확인하고 물 사용량이 적은 작업을 우선 배치하세요."],["토양수분 보전","멀칭과 관수 효율화로 수분 손실을 줄이세요."]],
      resident:[["가뭄 행동요령 확인","지역 가뭄단계와 제한급수 가능성을 확인하세요."],["공동체 정보공유","마을 단위로 급수시설 위치와 취약가구 지원체계를 공유하세요."]],
      manager:[["단계별 대응계획 가동","현재 단계와 전망을 반영해 선제적 용수대책을 가동하세요."],["취약지역 집중관리","평년 대비 저수율이 낮은 지역에 자원을 우선 배치하세요."]]
    },
    facility_safety_score:{
      farmer:[["이상징후 신고","균열·누수·침하를 발견하면 즉시 관리기관에 알리세요."],["통제구역 준수","점검·보수 중 시설 주변의 출입통제를 준수하세요."]],
      resident:[["시설 위험정보 확인","인근 시설의 점검등급과 비상대처 안내를 확인하세요."],["대피경로 점검","하류지역 거주자는 대피소와 이동경로를 확인하세요."]],
      manager:[["취약등급 우선조치","최근 등급이 낮거나 점검이 오래된 시설을 우선 보수하세요."],["점검주기 단축","반복 취약시설은 점검주기를 단축하세요."]]
    },
    water_quality_score:{
      farmer:[["관개용수 수질확인","농업용수 사용 전 최근 수질측정 결과를 확인하세요."],["관정 이용 주의","지하수 취약지역은 관정 사용 전 수질검사를 실시하세요."]],
      resident:[["수질 이상 신고","탁도·냄새·색 변화가 있으면 관계기관에 신고하세요."],["검사결과 확인","저수지와 지하수 수질정보를 확인하세요."]],
      manager:[["고위험 지표 재검사","COD·영양염류·클로로필 등 높은 지표를 재측정하세요."],["오염원 추적관리","상류 유입원과 주변 토지이용을 점검하세요."]]
    },
    disaster_response_score:{
      farmer:[["방류정보 확인","집중호우 전 방류계획과 농경지 침수 가능성을 확인하세요."],["농기계 이동","저지대 농기계와 자재를 안전한 곳으로 옮기세요."]],
      resident:[["대피소 위치 저장","가까운 대피소와 이동경로를 가족과 공유하세요."],["재난 알림 확인","호우 시 재난문자와 방류정보를 즉시 확인하세요."]],
      manager:[["대피수용력 보완","수용인원이 부족한 지역은 대체 대피시설을 지정하세요."],["방류-대피 훈련","방류와 하류지역 대피를 연계한 모의훈련을 실시하세요."]]
    }
  };

  function renderRec(){
    if(!currentRegion)return;
    const targets=weakest(currentRegion).slice(0,2);
    const items=[];
    targets.forEach(t=>(rec[t.key]?.[audience]||[]).forEach(([title,description])=>items.push({title,description})));
    if(!items.length)items.push({title:"데이터 보완 우선",description:"현장조사와 최신자료 갱신이 필요합니다."});
    document.getElementById("recommendationList").innerHTML=items.slice(0,4).map(x=>`<div class="recommendation-item"><strong>${x.title}</strong><p>${x.description}</p></div>`).join("");
  }

  function explain(r){
    if(!r)return;
    currentRegion=r;
    const w=weakest(r),first=w[0],second=w[1];
    document.getElementById("explainRegionTitle").textContent=r.region_name;
    document.getElementById("explainGrade").textContent=`${r.farmsafe_grade||"-"} · ${fmt(r.farmsafe_score,1)}점`;
    let text=`${r.region_name}의 FarmSafe 종합점수는 ${fmt(r.farmsafe_score,1)}점으로 ${r.farmsafe_grade||"평가"} 단계입니다.`;
    if(first){text+=` 가장 취약한 영역은 ${first.label}(${fmt(first.score,1)}점)`;if(second)text+=`이며, 다음으로 ${second.label}(${fmt(second.score,1)}점)이 낮습니다`;text+="."}
    text+=` 분석에는 ${fmt(r.scored_facility_count)}개 시설이 반영됐으며, 데이터 커버리지는 ${fmt(r.data_coverage_pct,1)}%입니다.`;
    document.getElementById("explainSummary").textContent=text;
    const ev=[];
    if(first)ev.push(`${first.label} 점수가 전국 상대분포에서 낮아 우선 확인 영역으로 분류됐습니다.`);
    if(Number(r.flood_event_count||0)>0)ev.push(`홍수 관련 기록이 ${fmt(r.flood_event_count)}건 집계되어 방류 이력과 대피계획 확인이 필요합니다.`);
    ev.push(Number(r.shelter_capacity||0)>0?`연계 대피소 수용가능 인원은 총 ${fmt(r.shelter_capacity)}명입니다.`:"공개자료상 대피소 수용력 정보가 충분하지 않아 보완조사가 필요합니다.");
    ev.push(Number(r.data_coverage_pct||0)<60?`데이터 커버리지가 ${fmt(r.data_coverage_pct,1)}%로 낮아 불확실성을 함께 고려해야 합니다.`:`데이터 커버리지가 ${fmt(r.data_coverage_pct,1)}%로 비교적 충분합니다.`);
    document.getElementById("explainEvidence").innerHTML=ev.map((x,i)=>`<div class="evidence-item" data-rank="${i+1}">${x}</div>`).join("");
    renderRec();
  }

  document.querySelectorAll(".audience-tab").forEach(btn=>btn.addEventListener("click",()=>{
    document.querySelectorAll(".audience-tab").forEach(x=>x.classList.remove("active"));
    btn.classList.add("active");audience=btn.dataset.audience;renderRec();
  }));

  const regionSelect=document.getElementById("regionSelect");
  if(regionSelect){
    regionSelect.addEventListener("change",e=>explain(regions.find(x=>x.region_name===e.target.value)));
    explain(regions.find(x=>x.region_name===regionSelect.value)||regions[0]);
  }
  window.addEventListener("resize",()=>setTimeout(()=>map.invalidateSize(),100));
})();
