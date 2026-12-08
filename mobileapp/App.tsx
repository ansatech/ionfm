import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { COLORS } from './src/theme';
import {
  Asset,
  AssetFormResult,
  Job,
  JobOutcome,
  JobType,
  PurchaseOrder,
  VanItem,
  Visit,
} from './src/types';
import {
  addDaysYmd,
  createInitialJobs,
  ENGINEERS,
  INITIAL_VAN_STOCK,
  nowHM,
  todayYmd,
} from './src/data/prototypeData';
import { mobileApi, getAuthToken } from './src/api/mobileApi';
import { visitStateOf } from './src/components/Common';
import { LoginScreen } from './src/screens/LoginScreen';
import { ScheduleScreen } from './src/screens/ScheduleScreen';
import { JobDetailScreen } from './src/screens/JobDetailScreen';
import {
  AssetDetailScreen,
  AssetFormScreen,
} from './src/screens/AssetScreens';
import {
  MaterialsScreen,
  RaisePOScreen,
} from './src/screens/MaterialsAndPOScreens';
import {
  ClientsScreen,
  MeScreen,
} from './src/screens/ClientsAndMeScreens';

type TabKey = 'sched' | 'cli' | 'me';
type SubScreen = 'today' | 'job' | 'asset' | 'form' | 'mat' | 'po';
type AppMode = 'checking' | 'login' | 'live' | 'demo';

function mapApiType(t: string): JobType {
  const lower = (t || '').toLowerCase();
  if (lower === 'service' || lower === 'ppm') return 'service';
  if (lower === 'project') return 'project';
  if (lower === 'install') return 'install';
  if (lower === 'quote') return 'quote';
  return 'call';
}

function mapApiScheduleToJobs(apiVisits: any[]): {
  jobs: Job[];
  visitToBackendId: Record<string, number>;
  jobToBackendId: Record<number, number>;
  assetToBackendId: Record<string, number>;
} {
  const jobMap = new Map<number, Job>();
  const visitToBackendId: Record<string, number> = {};
  const jobToBackendId: Record<number, number> = {};
  const assetToBackendId: Record<string, number> = {};

  for (const av of apiVisits || []) {
    const aj = av.job;
    if (!aj) continue;
    jobToBackendId[aj.jobNumber] = aj.id;

    const visitIdStr = String(av.id);
    visitToBackendId[visitIdStr] = av.id;

    const mappedVisit: Visit = {
      id: visitIdStr,
      eng: String(av.engineerId),
      date: av.date,
      start: av.startTime || '09:00',
      end: av.endTime || '11:00',
      trav: av.travelStartedAt || undefined,
      arr: av.arrivedAt || undefined,
      left: av.leftAt || undefined,
      outcome: av.outcome || 'Booked',
      ret: Boolean(av.isReturn),
      note: av.workCarriedOut || undefined,
      enote: av.officeOnlyNote || undefined,
      partsNeeded: av.partsNeeded || undefined,
      cname: av.customerName || undefined,
      csig: av.customerSigUrl || undefined,
      esig: av.engineerSigUrl || undefined,
    };

    if (!jobMap.has(aj.jobNumber)) {
      const aforms: Record<string, AssetFormResult> = {};
      const assets: Asset[] = (aj.jobAssets || []).map((ja: any) => {
        const sa = ja.asset || {};
        const aid = String(sa.id || ja.assetId);
        assetToBackendId[aid] = sa.id || ja.assetId;
        if (ja.formDataJson && ja.formStatus !== 'TODO') {
          aforms[aid] = {
            assetId: aid,
            answers: ja.formDataJson.answers || [],
            condition: ja.condition || 'Good',
            note: ja.remedialNotes || '',
            mediaCount: 0,
          };
        }
        return {
          id: aid,
          no: sa.assetNo || aid,
          name: sa.name || sa.type || 'Asset',
          type: sa.type || aj.category || 'Fire alarm',
          loc: sa.location || 'On site',
          serial: sa.serial || undefined,
          make: sa.make || undefined,
          model: sa.model || undefined,
          freq: sa.interval || 'Annual',
          last: sa.lastService || '—',
          next: sa.nextDue || '—',
          overdueDays: 0,
          cond: ja.condition || sa.condition || undefined,
          history: [],
        };
      });

      const site = aj.site || {};
      const client = aj.client || {};
      const address = [site.name, site.addressLine1, site.town, site.postcode]
        .filter(Boolean)
        .join(', ');

      jobMap.set(aj.jobNumber, {
        no: aj.jobNumber,
        type: mapApiType(aj.type),
        cat: aj.category || 'General',
        name: aj.name || aj.category,
        client: client.name || 'Client',
        site: site.name || 'Site',
        address: address || 'Site address',
        desc: aj.description || '',
        engNotes: aj.officeNotesForEngineer || undefined,
        engImp: Boolean(aj.engineerNoteImportant),
        st: aj.status || 'ALLOCATED',
        contacts: site.contactName
          ? [
              {
                name: site.contactName,
                phone: site.contactPhone || undefined,
                kind: 'Site',
              },
            ]
          : [],
        assets,
        docs: (aj.attachments || []).map((att: any) => ({
          id: String(att.id),
          name: att.name,
          kind: 'pdf',
          source: att.source || 'Office',
        })),
        mediaCount: 0,
        lines: (aj.costLines || []).map((l: any) => ({
          id: String(l.id),
          kind: l.kind === 'van' ? 'van' : 'app',
          desc: l.description,
          qty: l.qty,
          cost: l.unitCost,
          by: l.addedBy || 'Engineer',
        })),
        pos: (aj.purchaseOrders || []).map((p: any) => ({
          no: p.poNumber,
          supplier: p.supplier,
          type: p.deliveryType === 'Delivery' ? 'Delivery' : 'Collection',
          items: (p.lines || []).map((pl: any) => ({
            desc: pl.description,
            qty: pl.qty,
            cost: pl.unitCost,
          })),
          notes: p.notes || '',
          by: p.raisedBy || 'Engineer',
          createdAt: '',
        })),
        aforms,
        visits: [mappedVisit],
      });
    } else {
      jobMap.get(aj.jobNumber)!.visits.push(mappedVisit);
    }
  }

  return {
    jobs: Array.from(jobMap.values()),
    visitToBackendId,
    jobToBackendId,
    assetToBackendId,
  };
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('checking');
  const [engCode, setEngCode] = useState<string>('JM');
  const [liveEngineer, setLiveEngineer] = useState<{
    id: number;
    code: string;
    name: string;
    color: string;
    van: string;
    email: string;
    phone: string;
  } | null>(null);

  const [tab, setTab] = useState<TabKey>('sched');
  const [scr, setScr] = useState<SubScreen>('today');
  const [date, setDate] = useState<string>(todayYmd());
  const [jobs, setJobs] = useState<Job[]>(() => createInitialJobs());
  const [vanStock, setVanStock] = useState<Record<string, VanItem[]>>(
    () => JSON.parse(JSON.stringify(INITIAL_VAN_STOCK)),
  );
  const [clock, setClock] = useState<
    Record<string, { on?: string; off?: string }>
  >({});
  const [selectedJobNo, setSelectedJobNo] = useState<number | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [formOrigin, setFormOrigin] = useState<'job' | 'asset'>('job');
  const [toast, setToast] = useState<string>('');
  const [idMaps, setIdMaps] = useState<{
    visitToBackendId: Record<string, number>;
    jobToBackendId: Record<number, number>;
    assetToBackendId: Record<string, number>;
  }>({ visitToBackendId: {}, jobToBackendId: {}, assetToBackendId: {} });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 2600);
  };

  const loadLiveSchedule = useCallback(
    async (targetDate: string, engineerId?: number) => {
      try {
        const res = await mobileApi.getSchedule(targetDate, engineerId);
        if (res.engineer) {
          const e = res.engineer;
          setLiveEngineer({
            id: e.id,
            code: e.code,
            name: e.name,
            color: e.avatarColor || '#4F7CA3',
            van: e.vanReg || '—',
            email: e.email || '',
            phone: e.phone || '',
          });
          setEngCode(String(e.id));
        }
        setClock((prev) => ({
          ...prev,
          [String(res.engineer?.id || 'live')]: res.clock || {},
        }));
        const mapped = mapApiScheduleToJobs(res.visits || []);
        setJobs(mapped.jobs);
        setIdMaps({
          visitToBackendId: mapped.visitToBackendId,
          jobToBackendId: mapped.jobToBackendId,
          assetToBackendId: mapped.assetToBackendId,
        });
      } catch (e: any) {
        showToast(e?.message || 'Failed to load schedule');
      }
    },
    [],
  );

  useEffect(() => {
    (async () => {
      if (!getAuthToken()) {
        setMode('login');
        return;
      }
      try {
        await mobileApi.me();
        setMode('live');
        await loadLiveSchedule(date);
      } catch {
        setMode('login');
      }
    })();
  }, []);

  useEffect(() => {
    if (mode === 'live') {
      loadLiveSchedule(date, liveEngineer?.id);
    }
  }, [date, mode]);

  const engineer =
    mode === 'live' && liveEngineer
      ? liveEngineer
      : ENGINEERS.find((e) => e.code === engCode) || ENGINEERS[0];

  const dayVisits = useMemo(() => {
    const out: { job: Job; visit: Visit }[] = [];
    jobs.forEach((job) => {
      job.visits.forEach((visit) => {
        if (
          (mode === 'live' || visit.eng === engCode) &&
          visit.date === date
        ) {
          out.push({ job, visit });
        }
      });
    });
    return out.sort((a, b) => a.visit.start.localeCompare(b.visit.start));
  }, [jobs, engCode, date, mode]);

  const activeVisit = useMemo(() => {
    const today = todayYmd();
    for (const job of jobs) {
      for (const v of job.visits) {
        if (
          (mode === 'live' || v.eng === engCode) &&
          v.date === today &&
          ['travel', 'onsite'].includes(visitStateOf(v))
        ) {
          return { job, visit: v };
        }
      }
    }
    return null;
  }, [jobs, engCode, mode]);

  const currentJob = jobs.find((j) => j.no === selectedJobNo) || null;
  const currentVisit =
    currentJob?.visits.find((v) => v.id === selectedVisitId) || null;
  const currentAsset =
    currentJob?.assets.find((a) => a.id === selectedAssetId) || null;

  const updateVisitLocal = (
    jobNo: number,
    visitId: string,
    updater: (v: Visit) => Visit,
  ) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.no !== jobNo
          ? j
          : {
              ...j,
              visits: j.visits.map((v) => (v.id === visitId ? updater(v) : v)),
            },
      ),
    );
  };

  const handleClockAction = async (action: 'on' | 'off') => {
    if (action === 'off' && activeVisit) {
      showToast('Finish your current job before clocking off');
      return;
    }
    if (mode === 'live') {
      try {
        if (action === 'on') await mobileApi.clockOn();
        else await mobileApi.clockOff();
        await loadLiveSchedule(date, liveEngineer?.id);
        showToast(action === 'on' ? 'Clocked on' : 'Clocked off');
      } catch (e: any) {
        showToast(e?.message || 'Clock action failed');
      }
      return;
    }

    const t = nowHM();
    if (action === 'on') {
      setClock((prev) => ({ ...prev, [engCode]: { ...prev[engCode], on: t } }));
      showToast(`Clocked on at ${t}`);
    } else {
      setClock((prev) => ({
        ...prev,
        [engCode]: { ...prev[engCode], off: t },
      }));
      showToast(`Clocked off at ${t}`);
    }
  };

  const handleStartTravel = async () => {
    if (!currentJob || !currentVisit) return;
    const ckKey = mode === 'live' ? String(liveEngineer?.id || 'live') : engCode;
    if (!clock[ckKey]?.on) {
      showToast('Clock on first, from the Schedule page');
      return;
    }
    if (activeVisit && activeVisit.visit.id !== currentVisit.id) {
      showToast(`Finish job ${activeVisit.job.no} first`);
      return;
    }
    if (mode === 'live') {
      const vid = idMaps.visitToBackendId[currentVisit.id];
      if (vid) {
        await mobileApi.startTravel(vid);
        await loadLiveSchedule(date, liveEngineer?.id);
        showToast('Travel started. Drive safe');
        return;
      }
    }
    const t = nowHM();
    updateVisitLocal(currentJob.no, currentVisit.id, (v) => ({ ...v, trav: t }));
    showToast('Travel started. Drive safe');
  };

  const handleArrive = async () => {
    if (!currentJob || !currentVisit) return;
    const ckKey = mode === 'live' ? String(liveEngineer?.id || 'live') : engCode;
    if (!clock[ckKey]?.on) {
      showToast('Clock on first, from the Schedule page');
      return;
    }
    if (activeVisit && activeVisit.visit.id !== currentVisit.id) {
      showToast(`Finish job ${activeVisit.job.no} first`);
      return;
    }
    if (mode === 'live') {
      const vid = idMaps.visitToBackendId[currentVisit.id];
      if (vid) {
        await mobileApi.arriveOnSite(vid);
        await loadLiveSchedule(date, liveEngineer?.id);
        showToast('Arrived. Job is now in progress');
        return;
      }
    }
    const t = nowHM();
    updateVisitLocal(currentJob.no, currentVisit.id, (v) => ({
      ...v,
      trav: v.trav || t,
      arr: t,
      outcome: 'On site',
      left: undefined,
    }));
    showToast('Arrived. Job is now in progress');
  };

  const handleReopen = async () => {
    if (!currentJob || !currentVisit) return;
    if (mode === 'live') {
      const vid = idMaps.visitToBackendId[currentVisit.id];
      if (vid) {
        const created = await mobileApi.reopenVisit(vid);
        setDate(todayYmd());
        await loadLiveSchedule(todayYmd(), liveEngineer?.id);
        setSelectedVisitId(String(created.id));
        showToast('Reopened. Start travel or tap Arrived on site');
        return;
      }
    }
    const t = nowHM();
    const newVid = 'r-' + Date.now();
    const newVisit: Visit = {
      id: newVid,
      eng: engCode,
      date: todayYmd(),
      start: t,
      end: t,
      outcome: 'Booked',
      ret: true,
      note: currentVisit.note,
      enote: currentVisit.enote,
    };
    setJobs((prev) =>
      prev.map((j) =>
        j.no !== currentJob.no
          ? j
          : { ...j, visits: [...j.visits, newVisit] },
      ),
    );
    setSelectedVisitId(newVid);
    setDate(todayYmd());
    showToast('Reopened. Start travel or tap Arrived on site');
  };

  const handleSaveAssetForm = async (result: AssetFormResult) => {
    if (!currentJob) return;
    if (mode === 'live') {
      const jid = idMaps.jobToBackendId[currentJob.no];
      const aid = idMaps.assetToBackendId[result.assetId];
      if (jid && aid) {
        await mobileApi.saveAssetForm(jid, aid, {
          answers: result.answers,
          condition: result.condition || 'Good',
          remedialNotes: result.note,
        });
        await loadLiveSchedule(date, liveEngineer?.id);
      }
    }
    setJobs((prev) =>
      prev.map((j) =>
        j.no !== currentJob.no
          ? j
          : {
              ...j,
              aforms: { ...j.aforms, [result.assetId]: result },
            },
      ),
    );
    const failed = result.answers.includes('Fail');
    showToast(
      failed ? 'Saved. Asset failed, remedials noted' : 'Saved. Asset passed',
    );
    setScr(formOrigin === 'asset' ? 'asset' : 'job');
  };

  const handleCompleteJob = async (payload: {
    outcome: JobOutcome;
    note: string;
    enote: string;
    parts: string;
    cname: string;
    csig: string;
    esig: string;
  }) => {
    if (!currentJob || !currentVisit) return;
    if (mode === 'live') {
      const vid = idMaps.visitToBackendId[currentVisit.id];
      if (vid) {
        await mobileApi.completeVisit(vid, {
          outcome: payload.outcome,
          workCarriedOut: payload.note,
          officeOnlyNote: payload.enote,
          partsNeeded: payload.parts,
          customerName: payload.cname,
          customerSigUrl: payload.csig,
          engineerSigUrl: payload.esig,
        });
        await loadLiveSchedule(date, liveEngineer?.id);
        showToast(
          payload.outcome === 'Complete'
            ? 'Job complete. Sent to the office'
            : 'Visit sent to the office',
        );
        setScr('today');
        return;
      }
    }
    const t = nowHM();
    updateVisitLocal(currentJob.no, currentVisit.id, (v) => ({
      ...v,
      left: t,
      outcome:
        payload.outcome === 'Complete' || payload.outcome === 'End of day'
          ? 'Completed'
          : payload.outcome,
      out2: payload.outcome,
      note: payload.note,
      enote: payload.enote,
      partsNeeded: payload.parts,
      cname: payload.cname,
      csig: payload.csig,
      esig: payload.esig,
    }));
    showToast(
      payload.outcome === 'Complete'
        ? 'Job complete. Sent to the office'
        : 'Visit sent to the office',
    );
    setScr('today');
  };

  const renderContent = () => {
    if (mode === 'checking') {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.limeDeep} />
        </View>
      );
    }

    if (mode === 'login') {
      return (
        <LoginScreen
          onSuccess={async () => {
            setMode('live');
            await loadLiveSchedule(date);
          }}
          onDemoMode={() => {
            setJobs(createInitialJobs());
            setMode('demo');
          }}
        />
      );
    }

    if (tab === 'cli') return <ClientsScreen />;
    if (tab === 'me') {
      return (
        <MeScreen
          engineer={engineer}
          vanStock={vanStock[engCode] || INITIAL_VAN_STOCK.JM}
          onSwitchEngineer={(code) => {
            if (mode === 'demo') {
              setEngCode(code);
              setScr('today');
              showToast(`Switched to ${ENGINEERS.find((e) => e.code === code)?.name}`);
            }
          }}
        />
      );
    }

    if (scr === 'job' && currentJob && currentVisit) {
      return (
        <JobDetailScreen
          job={currentJob}
          visit={currentVisit}
          engineerName={engineer.name}
          onBack={() => setScr('today')}
          onStartTravel={handleStartTravel}
          onArrive={handleArrive}
          onReopen={handleReopen}
          onOpenAsset={(a: Asset) => {
            setSelectedAssetId(a.id);
            setScr('asset');
          }}
          onOpenAssetForm={(a: Asset) => {
            setSelectedAssetId(a.id);
            setFormOrigin('job');
            setScr('form');
          }}
          onAddPhoto={() => {
            setJobs((prev) =>
              prev.map((j) =>
                j.no !== currentJob.no
                  ? j
                  : { ...j, mediaCount: j.mediaCount + 1 },
              ),
            );
            showToast('Photo added to visit');
          }}
          onOpenMaterials={() => setScr('mat')}
          onOpenRaisePO={() => setScr('po')}
          onCompleteJob={handleCompleteJob}
        />
      );
    }

    if (scr === 'asset' && currentJob && currentVisit && currentAsset) {
      return (
        <AssetDetailScreen
          asset={currentAsset}
          canEditForm={visitStateOf(currentVisit) === 'onsite'}
          hasForm={!!currentJob.aforms[currentAsset.id]}
          onBack={() => setScr('job')}
          onOpenForm={() => {
            setFormOrigin('asset');
            setScr('form');
          }}
        />
      );
    }

    if (scr === 'form' && currentJob && currentAsset) {
      return (
        <AssetFormScreen
          asset={currentAsset}
          engineerName={engineer.name}
          existing={currentJob.aforms[currentAsset.id]}
          onBack={() => setScr(formOrigin === 'asset' ? 'asset' : 'job')}
          onSave={handleSaveAssetForm}
        />
      );
    }

    if (scr === 'mat' && currentJob) {
      return (
        <MaterialsScreen
          vanItems={vanStock[engCode] || INITIAL_VAN_STOCK.JM}
          engineerName={engineer.name}
          onBack={() => setScr('job')}
          onSave={async (newLines, deductions) => {
            if (mode === 'live') {
              const jid = idMaps.jobToBackendId[currentJob.no];
              if (jid) {
                await mobileApi.addMaterials(jid, {
                  engineerId: liveEngineer?.id,
                  items: newLines.map((l) => ({
                    kind: l.kind,
                    description: l.desc,
                    qty: l.qty,
                    unitCost: l.cost,
                  })),
                });
                await loadLiveSchedule(date, liveEngineer?.id);
              }
            }
            setJobs((prev) =>
              prev.map((j) =>
                j.no !== currentJob.no
                  ? j
                  : {
                      ...j,
                      lines: [
                        ...j.lines,
                        ...newLines.map((l, i) => ({
                          ...l,
                          id: `m-${Date.now()}-${i}`,
                        })),
                      ],
                    },
              ),
            );
            if (Object.keys(deductions).length > 0) {
              setVanStock((prev) => ({
                ...prev,
                [engCode]: (prev[engCode] || []).map((item) => ({
                  ...item,
                  qty: Math.max(0, item.qty - (deductions[item.id] || 0)),
                })),
              }));
            }
            showToast('Materials added to job');
            setScr('job');
          }}
        />
      );
    }

    if (scr === 'po' && currentJob) {
      return (
        <RaisePOScreen
          jobNo={currentJob.no}
          engineerName={engineer.name}
          onBack={() => setScr('job')}
          onSave={async (po: PurchaseOrder) => {
            if (mode === 'live') {
              const jid = idMaps.jobToBackendId[currentJob.no];
              if (jid) {
                await mobileApi.raisePo(jid, {
                  supplier: po.supplier,
                  deliveryType: po.type,
                  notes: po.notes,
                  items: po.items.map((i) => ({
                    description: i.desc,
                    qty: i.qty,
                    unitCost: i.cost,
                  })),
                });
                await loadLiveSchedule(date, liveEngineer?.id);
              }
            }
            setJobs((prev) =>
              prev.map((j) =>
                j.no !== currentJob.no ? j : { ...j, pos: [...j.pos, po] },
              ),
            );
            showToast(`${po.no} raised for ${po.supplier}`);
            setScr('job');
          }}
        />
      );
    }

    const ckKey = mode === 'live' ? String(liveEngineer?.id || 'live') : engCode;
    return (
      <ScheduleScreen
        date={date}
        onChangeDate={(delta) => setDate((d) => addDaysYmd(d, delta))}
        clockState={clock[ckKey]}
        onClockAction={handleClockAction}
        visits={dayVisits}
        onOpenJob={(jobNo, visitId) => {
          setSelectedJobNo(jobNo);
          setSelectedVisitId(visitId);
          setScr('job');
        }}
      />
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.outer} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.phoneFrame}>
          {mode === 'live' || mode === 'demo' ? (
            <View style={styles.brandBar}>
              <View style={styles.brandLeft}>
                <View style={styles.brandDot} />
                <Text style={styles.brandText}>ION Engineer</Text>
                <View style={styles.modeTag}>
                  <Text style={styles.modeTagText}>
                    {mode === 'live' ? 'LIVE' : 'DEMO'}
                  </Text>
                </View>
              </View>
              <View style={styles.brandRight}>
                <TouchableOpacity
                  style={styles.engBadge}
                  onPress={() => setTab('me')}
                >
                  <Text style={styles.engBadgeText}>{engineer.code}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={async () => {
                    if (mode === 'live') await mobileApi.logout();
                    setMode('login');
                  }}
                >
                  <Feather name="log-out" size={16} color={COLORS.muted} />
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          <View style={styles.screenBody}>{renderContent()}</View>

          {toast ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          {mode === 'live' || mode === 'demo' ? (
            <View style={styles.tabBar}>
              {(
                [
                  ['sched', 'calendar', 'Schedule'],
                  ['cli', 'briefcase', 'Clients'],
                  ['me', 'user', 'Me'],
                ] as const
              ).map(([k, icon, label]) => {
                const active = tab === k;
                return (
                  <TouchableOpacity
                    key={k}
                    style={styles.tabBtn}
                    onPress={() => {
                      if (k === 'sched' && tab === 'sched') {
                        setScr('today');
                      }
                      setTab(k);
                    }}
                  >
                    <Feather
                      name={icon}
                      size={20}
                      color={active ? COLORS.limeInk : COLORS.muted}
                    />
                    <Text
                      style={[
                        styles.tabLabel,
                        active && { color: COLORS.limeInk, fontWeight: '800' },
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: COLORS.ground,
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 460 : undefined,
    backgroundColor: COLORS.ground,
    borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
    borderRightWidth: Platform.OS === 'web' ? 1 : 0,
    borderColor: COLORS.line,
  },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.lime,
  },
  brandText: { fontSize: 15, fontWeight: '800', color: COLORS.head },
  modeTag: {
    backgroundColor: COLORS.soft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  modeTagText: { fontSize: 10, fontWeight: '800', color: COLORS.muted },
  engBadge: {
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeLine,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  engBadgeText: { fontSize: 12, fontWeight: '800', color: COLORS.limeInk },
  screenBody: { flex: 1 },
  toast: {
    position: 'absolute',
    bottom: 72,
    left: 16,
    right: 16,
    backgroundColor: COLORS.head,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  toastText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingVertical: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.muted },
});
