/* TapWay — PILOT ROAD NETWORK: REAL GEOGRAPHIC DATA (not demo data).
 *
 * Road geometry for the three pilot routes was retrieved on 2026-12-05 from the
 * public OSRM routing service (router.project-osrm.org), which routes on
 * OpenStreetMap road data. © OpenStreetMap contributors, ODbL 1.0.
 *
 * Processing (done once, then saved here so the app does not depend on OSRM at runtime):
 *  1. driving route between the city centres (Mansoura: Sheikh Hassanein Sq.,
 *     Port Said: city centre, Cairo: Ramses / 6th October Bridge area);
 *  2. consecutive OSRM steps on the same road (name + ref) merged;
 *     pieces shorter than 1.5 km merged into the previous piece;
 *  3. long pieces split into equal parts of at most 12 km  →  "segments";
 *  4. geometry simplified (Douglas–Peucker, ~13 m tolerance) and stored as
 *     Google encoded polylines (precision 5);
 *  5. governorate = the geoBoundaries ADM1 (OSM-based, 2017) polygon that contains the
 *     segment midpoint. Boundaries are approximate; treat the governorate as indicative.
 *
 * Road names are the OpenStreetMap names as returned by OSRM.
 * OpenStreetMap does NOT provide official Egyptian speed limits; limits live in
 * the separate speed-limit table (js/data/pilot-seed.js → db.pilotSpeedLimits).
 *
 * To refresh or extend: re-run the same procedure (see docs/road-monitoring-pilot.md). */
TW.pilotNetwork = {
  source: {
    geometry: 'OpenStreetMap via OSRM (router.project-osrm.org)',
    license: '© OpenStreetMap contributors — ODbL 1.0',
    retrievedAt: '2026-12-05',
    governorates: 'geoBoundaries gbOpen EGY ADM1 (OpenStreetMap / Wambacher, 2017) — ODbL 1.0'
  },
  boundariesUrl: 'https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/EGY/ADM1/geoBoundaries-EGY-ADM1_simplified.geojson',
  boundariesApi: 'https://www.geoboundaries.org/api/current/gbOpen/EGY/ADM1/',
  routes: [
 {
  "code": "PR-01",
  "nameAr": "المنصورة – بورسعيد",
  "nameEn": "Mansoura – Port Said",
  "from": "المنصورة",
  "to": "بورسعيد",
  "color": "#1f3c68",
  "id": "PR-01",
  "distanceKm": 121.8,
  "durationMin": 93,
  "segments": [
   {
    "roadName": "ميدان الشيخ حسنين",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 0,
    "lengthM": 3209,
    "polyline": "gum|Dsqo~Dp@B^qAoCgNfKoAqWtBaLvCiIEi@a@m@}QyCoXyEmDgFeScGcPl@m@zLW"
   },
   {
    "roadName": "شارع قناه السويس",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 3.2,
    "lengthM": 1904,
    "polyline": "iio|D_xr~DKoJiAwL_EeJ_GyGyAaFEuFxAoPQkDaCoC_ImDvByL"
   },
   {
    "roadName": "طريق دمياط الشرقى",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 5.1,
    "lengthM": 11778,
    "polyline": "aep|Dsbv~DdPlGcnAcj@gH}BaKIa`@jIyEs@sWwS{SgTuX_ScPiHaTiN}JyDc^aTqKcJ_WiPoN_L{w@o^u`@mVwHuHsFcK_[}a@}OmOoHwD{CgDyEkIsM{Z"
   },
   {
    "roadName": "طريق دمياط الشرقى",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 16.9,
    "lengthM": 11755,
    "polyline": "ki`}Dcma_EkBkEaMyR}IoKsAeFiB{NkK_[iHaOkLgM_OaKaI}KyQ{MoI}KmNkIeA{Jw@mo@aBeFmCoCaO{IgnAg~@}F{Ek@wAyAmHMkFcC}PkCqZAqDhAiJoAgLn@gMtH}YzBof@Xye@~A}_@eEak@"
   },
   {
    "roadName": "طريق دمياط, المنصوره الزراعى",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 28.6,
    "lengthM": 11432,
    "polyline": "}hh}Daau_E{@gT{FySuDs_@aPst@eOka@iAmSoBgMaTqk@gPyo@iD_JiUs`@sD{IeDcMyKwReHoJc`@a_@wLkJyTwYaVgQoIqE}h@qb@aZgY{[yn@"
   },
   {
    "roadName": "طريق دمياط, المنصوره الزراعى",
    "roadRef": "",
    "governorateEn": "Damietta",
    "startKm": 40.1,
    "lengthM": 11337,
    "polyline": "ijs}Diug`E{Woe@cXuLkYaJmCgB}Ug_@aDwHmFwSiBkBsPeEeNwHeEaAac@lE}PpCsSmBuCmAgD{Ck\\k`@_`@oFkl@aOmIi@oQwCqTyJmYoQqoAua@kO{J{GmH_JgE"
   },
   {
    "roadName": "طريق دمياط, راس البر",
    "roadRef": "",
    "governorateEn": "Damietta",
    "startKm": 51.4,
    "lengthM": 9447,
    "polyline": "}jd~Dggq`EmSyHgYaIoEmDyd@Fsb@kBiQ\\qbA}Lkc@mMqL}E_[_PmRaMcu@_x@mNe[yFwJcGuGuE{H{M}K_Pc\\{GcT"
   },
   {
    "roadName": "طريق دمياط, البستان",
    "roadRef": "",
    "governorateEn": "Damietta",
    "startKm": 60.9,
    "lengthM": 2750,
    "polyline": "wer~Dywy`EaNq_AaP}n@aKki@sHaL"
   },
   {
    "roadName": "شارع ترعه الشعراء",
    "roadRef": "",
    "governorateEn": "Damietta",
    "startKm": 63.6,
    "lengthM": 2589,
    "polyline": "q{s~Dw__aEm@gKoGmOcAkFW_gAiCw]}GsX"
   },
   {
    "roadName": "طريق دمياط, بورسعيد السريع",
    "roadRef": "",
    "governorateEn": "Damietta",
    "startKm": 66.2,
    "lengthM": 2624,
    "polyline": "sut~DeddaEgE}m@yAcHyDyIoFuFk}@yl@_@iC"
   },
   {
    "roadName": "طريق بورسعيد",
    "roadRef": "",
    "governorateEn": "Damietta",
    "startKm": 68.8,
    "lengthM": 7097,
    "polyline": "kkw~D{`haEvD}C|BiDjCuKnUedElw@u~DhEoWb@s@pAS`A\\j@jA"
   },
   {
    "roadName": "الطريق الساحلى الدولى",
    "roadRef": "10",
    "governorateEn": "Dakahlia",
    "startKm": 75.9,
    "lengthM": 9415,
    "polyline": "}`t~DctuaEQtLb@pApAd@dB{AzE_`@tBcZrIyd@dl@_pBbCuLjG{d@bW}w@fj@e`ClTamB"
   },
   {
    "roadName": "الطريق الساحلى الدولى",
    "roadRef": "10",
    "governorateEn": "Dakahlia",
    "startKm": 85.3,
    "lengthM": 9524,
    "polyline": "}rn~DgtfbE~PayAtqAg{F`G_Mjf@}l@|KuPv`AyiC"
   },
   {
    "roadName": "الطريق الساحلى الدولى",
    "roadRef": "10",
    "governorateEn": "Dakahlia",
    "startKm": 94.9,
    "lengthM": 9555,
    "polyline": "cpg~D_cxbEj}C_vHdrB}dF"
   },
   {
    "roadName": "الطريق الساحلى الدولى",
    "roadRef": "10",
    "governorateEn": "Port Said",
    "startKm": 104.4,
    "lengthM": 8970,
    "polyline": "q~~}D}_icEt~AeeEly@cuBnJ{NzFwE~KaGPq@Q}@mAK{}@dHaWk@qh@gKkAwAP{K"
   },
   {
    "roadName": "شارع سعد زغلول",
    "roadRef": "",
    "governorateEn": "Port Said",
    "startKm": 113.4,
    "lengthM": 8395,
    "polyline": "yh}}D{rtcErOwpAbJyjAn_@cyCtZeeB~f@ugAwOkJA~@xCd@rD|B"
   }
  ]
 },
 {
  "code": "PR-02",
  "nameAr": "المنصورة – القاهرة",
  "nameEn": "Mansoura – Cairo",
  "from": "المنصورة",
  "to": "القاهرة",
  "color": "#14807d",
  "id": "PR-02",
  "distanceKm": 129,
  "durationMin": 120,
  "segments": [
   {
    "roadName": "ميدان الشيخ حسنين",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 0,
    "lengthM": 2289,
    "polyline": "gum|Dsqo~DfUsHfAdGe@_FX_@rVsHhPx_@yMs]"
   },
   {
    "roadName": "شارع محمود شاهين",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 2.3,
    "lengthM": 2411,
    "polyline": "_cl|Dobp~DjEiAns@a\\`GaHd^g[`PtJ"
   },
   {
    "roadName": "طريق بنها, المنصوره",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 4.7,
    "lengthM": 10583,
    "polyline": "yoh|Do{q~DlUh]~x@pkBra@rq@vmBvoCvbAxnBnXzVzYh^h`@dZ"
   },
   {
    "roadName": "طريق المنصوره, ميت غمر",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 15.3,
    "lengthM": 7565,
    "polyline": "qt|{Daka~D~LbMzDhL\\fLmBjlA`AhGtBzExH`GnGnAt}BxJ`bBgEhGn@jk@bL"
   },
   {
    "roadName": "طريق المنصوره, ميت غمر",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 22.8,
    "lengthM": 7555,
    "polyline": "utr{Dag|}Dlb@|Hll@tH~}@hTzb@rDjj@|M~p@~FvQ~CbbBrJ`XhC"
   },
   {
    "roadName": "طريق المنصوره, ميت غمر",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 30.4,
    "lengthM": 7410,
    "polyline": "ste{Dsly}DtqBrQxn@lJ|VvBt`EhDr`@}C"
   },
   {
    "roadName": "طريق المنصوره, ميت غمر",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 37.8,
    "lengthM": 6650,
    "polyline": "{vxzDmjx}DtxCwNtMpBrCBdFyArI{F~LyWpFsD`a@yGplBaE"
   },
   {
    "roadName": "طريق المنصوره, ميت غمر",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 44.5,
    "lengthM": 2559,
    "polyline": "{rmzDonz}DvXg@nGw@xeBqj@"
   },
   {
    "roadName": "طريق بنها, ميت غمر",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 47,
    "lengthM": 6491,
    "polyline": "yiizDa}{}DfqBso@nDk@d|@jEhmBfNp~@`N"
   },
   {
    "roadName": "طريق بنها, ميت غمر",
    "roadRef": "",
    "governorateEn": "Dakahlia",
    "startKm": 53.5,
    "lengthM": 10040,
    "polyline": "_g~yDkj|}DvLn@nUFvzArR~Y`Fpo@`EhkAlDz_@[l{@dBtvA`ZdSnC~Yq@`XkBlW_@"
   },
   {
    "roadName": "طريق بنها, ميت غمر",
    "roadRef": "",
    "governorateEn": "Qalyubia",
    "startKm": 63.6,
    "lengthM": 3029,
    "polyline": "mylyDofz}DtSi@jDt@dCpBjy@xbBpQ~`@"
   },
   {
    "roadName": "طريق بنها, ميت غمر",
    "roadRef": "",
    "governorateEn": "Qalyubia",
    "startKm": 66.6,
    "lengthM": 6993,
    "polyline": "gniyDw|u}DrZhn@bFtFhKnE||Ap^pNhJxJfJ|sBpzB~CtFW|B_AbAcBTuBiAc@{Bt@kD"
   },
   {
    "roadName": "الطريق الدائري الإقليمي",
    "roadRef": "515",
    "governorateEn": "Qalyubia",
    "startKm": 73.6,
    "lengthM": 2176,
    "polyline": "}t`yDujn}DtV{e@fd@cu@`DiClCa@jCRtD~A"
   },
   {
    "roadName": "طريق شبرا, بنها الحر",
    "roadRef": "",
    "governorateEn": "Qalyubia",
    "startKm": 75.8,
    "lengthM": 10954,
    "polyline": "md~xDmiq}Dh{AnuAtF~DdJpD|_@rIjG|DdNpNdLtFhPtBbg@bBxNeAz^_IjGuBzIqFhTaUtaA{o@nNqGlS{Gln@sLh`Aic@"
   },
   {
    "roadName": "طريق شبرا, بنها الحر",
    "roadRef": "",
    "governorateEn": "Qalyubia",
    "startKm": 86.7,
    "lengthM": 11584,
    "polyline": "ofmxDozq}DlXuPpMeFn}@uSbs@iJ~FoBbTqKdKqCnI{@tIEjPrB`k@xPxzDvuAvT`HpQzCbnBxQ"
   },
   {
    "roadName": "طريق شبرا, بنها الحر",
    "roadRef": "",
    "governorateEn": "Qalyubia",
    "startKm": 98.3,
    "lengthM": 11027,
    "polyline": "u|ywDc}o}DnTpBpV~@tTQbTyA~TsD`PeEh}@e^zVsE`T[zx@dGtOBby@qHv_@}FtXgBbIsBbFaC~xAw~@zJcCb[oCvQsD"
   },
   {
    "roadName": "طريق شبرا, بنها الحر",
    "roadRef": "",
    "governorateEn": "Qalyubia",
    "startKm": 109.3,
    "lengthM": 10066,
    "polyline": "kmgwDqot}Dhm@mQnL_HnJyLzNg^dF{InQsSlM{GfJu@xKbAfk@jQhNpBdn@R|Bg@pBoDzGcU~Xi[fFoCxN[lFeFrA_EhE{]p_@euBzAe@|DrB`LlB"
   },
   {
    "roadName": "شارع بورسعيد",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 119.4,
    "lengthM": 2343,
    "polyline": "_c{vDkd~}DrnA|XdH|GlB~FrAxIr@|@~Jq@hCgA"
   },
   {
    "roadName": "شارع بورسعيد",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 121.7,
    "lengthM": 5977,
    "polyline": "erwvDqp|}Dj@WjB_Hh@Obt@bXtqAna@j{@~Y[g@xCqYfH`Aj@vCjRnTtJ~QbExNl@fM"
   },
   {
    "roadName": "كوبرى 6 أكتوبر",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 127.7,
    "lengthM": 1546,
    "polyline": "wrovDsrx}DtAdIc@jQxA~HzBjDrGtBtBpBlMf`@"
   }
  ]
 },
 {
  "code": "PR-03",
  "nameAr": "القاهرة – بورسعيد",
  "nameEn": "Cairo – Port Said",
  "from": "القاهرة",
  "to": "بورسعيد",
  "color": "#7b61c9",
  "id": "PR-03",
  "distanceKm": 196.9,
  "durationMin": 143,
  "segments": [
   {
    "roadName": "كوبري 6 أكتوبر",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 0,
    "lengthM": 1785,
    "polyline": "wonvDe~u}DhBfClBtFjTfVAhAwJbNtHcKgE}EqA}CjII"
   },
   {
    "roadName": "شارع رمسيس",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 1.8,
    "lengthM": 5773,
    "polyline": "etmvD{au}Dj@aA}ToVgFwLkd@}~AiRy~@}@gMmAuG{BeFoLsOPgDxa@au@W}CcHaJ"
   },
   {
    "roadName": "شارع صلاح سالم",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 7.6,
    "lengthM": 3290,
    "polyline": "}dpvD_c_~Due@ekBaJcRaTkZwPu]"
   },
   {
    "roadName": "شارع العروبه",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 10.8,
    "lengthM": 6037,
    "polyline": "o}rvDk|d~DqxBiyEka@cbAu@yF}@mBeBR{@nEwKhK{A|@{E|@"
   },
   {
    "roadName": "شارع جوزيف تيتو",
    "roadRef": "",
    "governorateEn": "Cairo",
    "startKm": 16.9,
    "lengthM": 4825,
    "polyline": "sxxvDwmm~DkJSwEcCknAecBod@ur@_Wep@yAgAqF]gAy@qCsM"
   },
   {
    "roadName": "طريق القاهرة, الاسماعيليه الصحراوي",
    "roadRef": "15",
    "governorateEn": "Cairo",
    "startKm": 21.7,
    "lengthM": 11038,
    "polyline": "yh~vDeot~DaiCmvNaWizD"
   },
   {
    "roadName": "طريق القاهرة, الاسماعيليه الصحراوي",
    "roadRef": "15",
    "governorateEn": "Qalyubia",
    "startKm": 32.7,
    "lengthM": 10834,
    "polyline": "}jcwD}aj_Egn@wlJoByc@gIkqAgi@soE"
   },
   {
    "roadName": "طريق القاهرة, الاسماعيليه الصحراوي",
    "roadRef": "15",
    "governorateEn": "Cairo",
    "startKm": 43.6,
    "lengthM": 10919,
    "polyline": "erfwDow_`E}VitBoCwM}CgHcuAg|B}FcMkHkLaFsEwB_G_FqGwtDwfG"
   },
   {
    "roadName": "طريق القاهرة, الاسماعيليه الصحراوي",
    "roadRef": "15",
    "governorateEn": "Cairo",
    "startKm": 54.5,
    "lengthM": 10925,
    "polyline": "qbqwDo|q`Eo|JelP"
   },
   {
    "roadName": "طريق القاهرة, الاسماعيليه الصحراوي",
    "roadRef": "15",
    "governorateEn": "Ismailia",
    "startKm": 65.4,
    "lengthM": 11157,
    "polyline": "a`}wDuicaE}eGm~J_eBglE"
   },
   {
    "roadName": "طريق القاهرة, الاسماعيليه الصحراوي",
    "roadRef": "15",
    "governorateEn": "Ismailia",
    "startKm": 76.6,
    "lengthM": 10784,
    "polyline": "_mhxDkvuaE{zG_|PsOad@"
   },
   {
    "roadName": "طريق القاهرة, الاسماعيليه الصحراوي",
    "roadRef": "15",
    "governorateEn": "Ismailia",
    "startKm": 87.4,
    "lengthM": 9784,
    "polyline": "oyqxDmxhbEeK_UccCmkGiFeJqFuFsG_E{lC_kA}CaGByCdAgCfDaBtH]nB^zB|CKrFi@lA_PtL"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Ismailia",
    "startKm": 97.2,
    "lengthM": 10792,
    "polyline": "en{xDewtbEke@v\\iHnDiOtDywGjf@k`AtLkHZwIWoJuAgk@oPsH{Duk@sb@aM{EsVoF"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Al Sharqia",
    "startKm": 107.9,
    "lengthM": 10824,
    "polyline": "gpmyDcetbEqj@cLsYcBeOyDaLcG{FgFcNoRaGqF}HaEaG}AuN{@u~@zAwKsBgTyIoGyAyy@oEit@gB}SwD{a@_RiZ{HoLyE}IqFgn@oh@kWcR"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Al Sharqia",
    "startKm": 118.8,
    "lengthM": 10731,
    "polyline": "}a_zDgvzbEkIiEcNuEiUkE_L_AirAHkf@gAeZwAu[sFuUwHyxA_t@iOgJkcAsx@cOuIuPiGiMmCylAuM"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Al Sharqia",
    "startKm": 129.5,
    "lengthM": 10899,
    "polyline": "mtpzDuaacEmP_AeKiBweBmj@ey@_PsSoIaOeLqIuJy^kn@wM_R_rAagAiHuEgKyE_S_FaLeAenAsDch@_@"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Al Sharqia",
    "startKm": 140.4,
    "lengthM": 10820,
    "polyline": "wra{DqnicEkiE{A}tC}H}L{@wOiCiOeEicCs`Ak^{RgVuP"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Port Said",
    "startKm": 151.2,
    "lengthM": 10933,
    "polyline": "_}s{D}nmcEirIsvFgQgKqJ_DmOkByjANyK_@cTcEsq@qS"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Port Said",
    "startKm": 162.1,
    "lengthM": 10899,
    "polyline": "}~d|DkvvcEsc@eMgJcAqIMmqA~Ay_@Skk@~B_]~BmWaAgLL{o@`Eu_@{Aag@@wSwBcM_@mlBvJm]hCmYb@"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Port Said",
    "startKm": 173,
    "lengthM": 10750,
    "polyline": "o_x|DunvcEaOYaZyBgo@yAg~@tA}n@Lea@nBcLw@kReGqKuAsxAm@}u@yAynBd@ed@sAwMBsJkA"
   },
   {
    "roadName": "محور 30 يونيو",
    "roadRef": "",
    "governorateEn": "Port Said",
    "startKm": 183.8,
    "lengthM": 9773,
    "polyline": "gyj}DadwcEuGwBqG_EwT_UkGgDmHcCgM}A}n@WwYeBw]yG{XwJa]iRyk@sg@iUqOeHaI}KmSeXqHo@cBXiBhV}b@vGgPjHuLcDuj@iFgl@"
   },
   {
    "roadName": "شارع الشهداء",
    "roadRef": "",
    "governorateEn": "Port Said",
    "startKm": 193.6,
    "lengthM": 3484,
    "polyline": "ywt}Dm_bdEs`@dCwJ|A{JXs|AqeA}IwEA~@xCd@rD|B"
   }
  ]
 }
]
};
