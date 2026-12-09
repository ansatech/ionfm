import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { AddressRow, Contacts, OfficeNote, TimerButtons } from '@/components/Visit';
import { Btn, Chip, Circ, Empty, Sheet, StateChip, TypeTag } from '@/components/ui';
import { useNow } from '@/lib/actions';
import { api } from '@/lib/api';
import { useData } from '@/lib/data';
import { addDays, ampm, andList, daysTo, hm, longDate, minsBetween, timeOf, todayYmd } from '@/lib/format';
import { sendPing } from '@/lib/location';
import { C } from '@/lib/theme';
import type { Visit } from '@/lib/types';
import { isQuote, myAssets, vState } from '@/lib/visit';

export default function ScheduleScreen() {
  const d = useData();
  const { date, setDate, schedules, loading, errors, loadSchedule, refreshClock } = d;
  const sched = schedules[date];
  const today = date === todayYmd();
  const [pick, setPick] = useState(false);

  useEffect(() => {
    if (!schedules[date] && !loading[date]) void loadSchedule(date);
  }, [date, schedules, loading, loadSchedule]);

  // Refresh when coming back to this screen, and every minute while it is open.
  useFocusEffect(
    useCallback(() => {
      void loadSchedule(date);
      const t = setInterval(() => void loadSchedule(date), 60000);
      return () => clearInterval(t);
    }, [date, loadSchedule]),
  );

  const refresh = () => {
    void loadSchedule(date);
    void refreshClock();
  };

  const visits = sched?.visits || [];
  const err = errors[date];
  const viewing = d.canPickEngineer ? sched?.engineer || d.engineers.find((e) => e.id === d.viewEngineerId) : null;

  return (
    <Screen tabs refreshing={!!loading[date] && !!sched} onRefresh={refresh}>
      <View style={s.pdate3}>
        <Circ onPress={() => setDate(addDays(date, -1))} text="‹" label="Previous day" />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T w={800} style={s.dsmall}>
            {today ? 'TODAY' : date < todayYmd() ? 'EARLIER' : 'COMING UP'}
          </T>
          <T w={800} style={{ fontSize: 19, color: C.head, textAlign: 'center' }} numberOfLines={1}>
            {longDate(date)}
          </T>
        </View>
        <Circ onPress={() => setDate(addDays(date, 1))} text="›" label="Next day" />
      </View>
      {!today ? (
        <Pressable onPress={() => setDate(todayYmd())} style={{ alignSelf: 'center', marginTop: -6, marginBottom: 8 }} accessibilityRole="button">
          <T w={700} style={{ fontSize: 12.5, color: C.limeInk }}>
            Back to today
          </T>
        </Pressable>
      ) : null}

      {viewing !== null && d.canPickEngineer ? (
        <Pressable style={s.viewing} onPress={() => setPick(true)} accessibilityRole="button">
          <Icon name="users" size={15} color={C.limeInk} />
          <T style={{ flex: 1, fontSize: 12.5 }} numberOfLines={1}>
            Viewing{' '}
            <T w={700} style={{ fontSize: 12.5, color: C.head }}>
              {viewing ? viewing.name : 'an engineer'}
            </T>
          </T>
          <T w={700} style={{ fontSize: 12.5, color: C.limeInk }}>
            Change
          </T>
        </Pressable>
      ) : null}

      {today ? <ClockCard visits={visits} /> : null}

      {!sched && loading[date] ? (
        <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} />
      ) : err && !sched ? (
        <View style={s.errBox}>
          <T style={{ color: C.redInk, fontSize: 13, textAlign: 'center' }}>
            {/no engineer/i.test(err) ? 'No engineer profile is set up yet. Ask the office to add you as an engineer.' : err}
          </T>
          <Btn label="Try again" size="sm" onPress={refresh} />
        </View>
      ) : visits.length ? (
        visits.map((v) => <DayCard key={v.id} v={v} others={d.others[date]?.[v.jobId] || []} />)
      ) : (
        <Empty text="No visits booked." sub={today ? 'Pull down to refresh.' : undefined} />
      )}

      <Sheet
        visible={pick}
        title="Whose schedule?"
        search
        value={String(sched?.engineer?.id || d.viewEngineerId || '')}
        options={d.engineers.map((e) => ({ v: String(e.id), l: e.name, sub: e.vanReg ? `Van ${e.vanReg}` : undefined, c: e.avatarColor }))}
        onClose={() => setPick(false)}
        onPick={(v) => {
          setPick(false);
          d.setViewEngineerId(Number(v));
        }}
      />
    </Screen>
  );
}

function ClockCard({ visits }: { visits: Visit[] }) {
  useNow();
  const { clock, setClock, showToast, myEngineerId } = useData();
  const [busy, setBusy] = useState(false);
  const on = clock ? timeOf(clock.clockedOnAt) : '';
  const off = clock?.clockedOffAt ? timeOf(clock.clockedOffAt) : '';
  const mins = !on ? 0 : minsBetween(on, off || null);

  const act = async (kind: 'on' | 'off') => {
    if (kind === 'off') {
      const a = visits.find((v) => v.date === todayYmd() && (vState(v) === 'travel' || vState(v) === 'onsite'));
      if (a) {
        showToast('Finish your current job before clocking off');
        return;
      }
    }
    setBusy(true);
    try {
      const c = kind === 'on' ? await api.clockOn() : await api.clockOff();
      setClock(c || null);
      const t = timeOf(kind === 'on' ? c?.clockedOnAt : c?.clockedOffAt) || '';
      showToast(kind === 'on' ? `Clocked on at ${ampm(t)}` : `Clocked off at ${ampm(t)}`);
      if (myEngineerId) void sendPing(kind === 'on' ? 'clock_on' : 'clock_off', { engineerId: myEngineerId });
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[s.pclk3, on && !off && { borderColor: C.lime, backgroundColor: C.limeSoft }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontSize: 12, color: C.muted }}>{!on ? 'Not clocked on' : off ? `Clocked off at ${ampm(off)}` : `Clocked on since ${ampm(on)}`}</T>
        <T w={800} style={{ fontSize: 22, color: C.head }}>
          {hm(mins)}
        </T>
      </View>
      {!on ? (
        <Btn label="Clock on" kind="go" onPress={() => act('on')} busy={busy} style={{ height: 42 }} />
      ) : off ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Icon name="check" size={15} color={C.limeInk} />
          <T w={700} style={{ fontSize: 13, color: C.limeInk }}>
            Done
          </T>
        </View>
      ) : (
        <Btn label="Clock off" onPress={() => act('off')} busy={busy} style={{ height: 42 }} />
      )}
    </View>
  );
}

function DayCard({ v, others }: { v: Visit; others: string[] }) {
  const { engineerId } = useData();
  const j = v.job;
  const s = vState(v);
  const open = () => router.push({ pathname: '/visit/[id]', params: { id: String(v.id), date: v.date } });
  const details = () => router.push({ pathname: '/visit/[id]/details', params: { id: String(v.id), date: v.date } });
  const q = isQuote(v);
  const today = v.date === todayYmd();
  const as = j.type === 'SERVICE' ? myAssets(v, engineerId) : [];
  const overdue = as.filter((a) => (daysTo(a.asset.nextServiceDue) ?? 1) < 0).length;
  const nDocs = (j.attachments || []).length;
  const chip =
    s === 'onsite' ? <StateChip kind="onsite" /> : s === 'travel' ? <StateChip kind="travel" /> : s === 'done' ? <Chip outcome={v.outcome} /> : v.isReturn ? <StateChip kind="return" /> : null;

  if (s === 'done') {
    return (
      <Pressable style={[s_card.pcard, { opacity: 0.8, gap: 4 }]} onPress={open} accessibilityRole="button">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TypeTag type={j.type} />
              <T w={700} style={{ fontSize: 15, color: C.head }}>
                {q ? 'QU-' : ''}
                {j.jobNumber}
              </T>
            </View>
            <T w={700} style={{ fontSize: 15.5, color: C.head }}>
              {j.name || j.category}
            </T>
            <T style={{ fontSize: 12.5, color: C.muted }}>{j.client.name}</T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            {chip}
            <T w={700} style={{ fontSize: 11.5, color: C.muted }}>
              {ampm(v.arrivedAt)} to {ampm(v.leftAt)}
            </T>
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <View style={[s_card.pcard, s === 'travel' && s_card.travel, s === 'onsite' && s_card.onsite]}>
      {chip ? <View style={{ position: 'absolute', top: 10, right: 10, zIndex: 1 }}>{chip}</View> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 90 }}>
        <TypeTag type={j.type} />
        <T w={700} style={{ fontSize: 15, color: C.head }}>
          {q ? 'QU-' : ''}
          {j.jobNumber}
        </T>
        <T w={800} style={{ fontSize: 13.5, color: C.muted }}>
          {ampm(v.startTime)}
        </T>
      </View>
      <Pressable onPress={open} accessibilityRole="button">
        <T w={700} style={{ fontSize: 15.5, color: C.head }}>
          {j.name || j.category}
        </T>
        <T style={{ fontSize: 12.5, color: C.muted }}>{j.client.name}</T>
      </Pressable>
      <AddressRow v={v} />
      {others.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="users" size={15} color={C.limeInk} />
          <T style={{ fontSize: 12.5, flex: 1 }}>With {andList(others)}</T>
        </View>
      ) : null}
      {j.description || j.returnVisitDesc ? (
        <Pressable onPress={details} style={s_card.pwd} accessibilityRole="button" accessibilityHint="Shows the full job details">
          <T style={{ fontSize: 12.5 }} numberOfLines={3}>
            {j.returnVisitDesc ? (
              <T w={700} style={{ fontSize: 12.5, color: C.head }}>
                Return visit:{' '}
              </T>
            ) : null}
            {j.returnVisitDesc || j.description}
          </T>
          <T w={700} style={{ fontSize: 12, color: C.limeInk, marginTop: 2 }}>
            View all ›
          </T>
        </Pressable>
      ) : null}
      {j.extraWorks || j.extraWorksDesc ? (
        <View style={s_card.pexl}>
          <Icon name="alert" size={13} color={C.amberInk} />
          <T w={700} style={{ fontSize: 12, color: C.amberInk }}>
            Extra works requested by site
          </T>
        </View>
      ) : null}
      <OfficeNote v={v} />
      <Contacts v={v} />
      {j.type === 'SERVICE' ? (
        <Pressable onPress={details} style={s_card.pas} accessibilityRole="button">
          <Icon name="shield" size={15} color={C.limeInk} />
          <T style={{ flex: 1, fontSize: 12.5 }}>
            <T w={700} style={{ fontSize: 12.5, color: C.head }}>
              {as.length} asset{as.length === 1 ? '' : 's'} to service
            </T>
            {overdue ? <T w={700} style={{ fontSize: 12.5, color: C.redInk }}>{`  ${overdue} overdue`}</T> : null}
          </T>
          <T w={700} style={{ fontSize: 12, color: C.limeInk }}>
            View
          </T>
        </Pressable>
      ) : null}
      {nDocs ? (
        <Pressable onPress={details} style={s_card.patt} accessibilityRole="button">
          <Icon name="doc" size={16} color={C.muted} />
          <T w={700} style={{ fontSize: 13, color: C.head, flex: 1 }}>
            Attachments
          </T>
          <View style={s_card.badge}>
            <T w={800} style={{ fontSize: 11, lineHeight: 14, color: C.limeInk }}>
              {nDocs}
            </T>
          </View>
          <T style={{ color: C.muted }}>›</T>
        </Pressable>
      ) : null}
      {today ? (
        <TimerButtons v={v} onOpen={open} openLabel={v.arrivedAt ? (q ? 'Continue quote' : 'Continue job') : q ? 'Open quote' : 'Open job'} />
      ) : (
        <Btn label={q ? 'Open quote' : 'Open job'} kind="go" onPress={open} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  pdate3: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 4, paddingHorizontal: 2, paddingBottom: 12 },
  dsmall: { fontSize: 10.5, letterSpacing: 0.8, color: C.muted },
  pclk3: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 12 },
  viewing: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 10 },
  errBox: { alignItems: 'center', gap: 10, padding: 16, backgroundColor: C.redSoft, borderRadius: 14, borderWidth: 1, borderColor: C.redLine },
});

const s_card = StyleSheet.create({
  pcard: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 12, marginBottom: 12, gap: 8 },
  travel: { borderColor: C.blueLine, shadowColor: C.blueLine, shadowOpacity: 0.6, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } },
  onsite: { borderColor: C.lime, shadowColor: C.lime, shadowOpacity: 0.5, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } },
  pwd: { backgroundColor: C.soft, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 9 },
  pexl: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.amberSoft, borderRadius: 8, paddingVertical: 4, paddingHorizontal: 8, alignSelf: 'flex-start' },
  pas: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  patt: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 9, borderRadius: 12, backgroundColor: C.soft },
  badge: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: C.limeSoft, alignItems: 'center', justifyContent: 'center' },
});
