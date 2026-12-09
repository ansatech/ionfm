import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useNow, useVisitActions } from '@/lib/actions';
import { hhmm } from '@/lib/format';
import { C } from '@/lib/theme';
import type { Visit } from '@/lib/types';
import { contactsOf, isToday, mapsUrl, addressOf, onsiteMins, travelMins, vState } from '@/lib/visit';

import { Icon } from './Icon';
import { T } from './T';
import { Btn } from './ui';

/** Travel and On site timer buttons (prototype timerBtns). */
export function TimerButtons({ v, openLabel, onOpen }: { v: Visit; openLabel?: string; onOpen?: () => void }) {
  useNow();
  const { startTravel, arrive, busy } = useVisitActions();
  const s = vState(v);
  const live = isToday(v) && s !== 'done';
  const btn = (kind: 'travel' | 'onsite') => {
    const run = kind === 'travel' ? s === 'travel' : s === 'onsite';
    const mins = kind === 'travel' ? travelMins(v) : onsiteMins(v);
    const lab = kind === 'travel' ? 'Travel' : 'On site';
    return (
      <Pressable
        key={kind}
        accessibilityRole="button"
        accessibilityLabel={`${lab}${run ? ', running' : ''}`}
        disabled={!live || busy !== null}
        onPress={() => (kind === 'travel' ? startTravel(v) : arrive(v))}
        style={({ pressed }) => [st.ptb2, run && st.run, (!live || busy !== null) && { opacity: 0.55 }, pressed && { opacity: 0.8 }]}>
        <Icon name={kind === 'travel' ? 'van' : 'pin'} size={17} color={C.limeInk} />
        <T w={800} style={{ color: C.head, fontSize: 14 }}>
          {lab}
        </T>
        <View style={st.em}>
          <T w={800} style={{ fontSize: 13, color: C.limeInk, letterSpacing: 0.3 }}>
            {hhmm(mins)}
          </T>
        </View>
      </Pressable>
    );
  };
  return (
    <View style={st.row}>
      {onOpen ? (
        <>
          {v.arrivedAt ? btn('onsite') : btn('travel')}
          <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [st.ptb2, st.open, pressed && { opacity: 0.8 }]}>
            <Icon name="jobs" size={17} color={C.limeInk} />
            <T w={800} style={{ color: C.head, fontSize: 14 }}>
              {openLabel}
            </T>
          </Pressable>
        </>
      ) : (
        <>
          {btn('travel')}
          {btn('onsite')}
        </>
      )}
    </View>
  );
}

export function AddressRow({ v, bold }: { v: Visit; bold?: boolean }) {
  return (
    <View style={st.paddr}>
      <Icon name="pin" size={15} color={C.muted} />
      <T style={{ flex: 1, fontSize: 12.5 }}>
        {bold ? (
          <>
            <T w={700} style={{ fontSize: 12.5, color: C.head }}>
              {v.job.client.name}
            </T>
            {'\n'}
          </>
        ) : null}
        {addressOf(v)}
      </T>
      <Btn label="Navigate" icon="pin" size="sm" style={{ height: 30, paddingHorizontal: 10 }} onPress={() => void Linking.openURL(mapsUrl(v))} />
    </View>
  );
}

export function Contacts({ v }: { v: Visit }) {
  return (
    <>
      {contactsOf(v).map((c, i) => (
        <View key={i} style={st.pcon}>
          <View style={{ flex: 1 }}>
            <T w={700} style={{ fontSize: 13, color: C.head }}>
              {c.name}
            </T>
            <T style={{ fontSize: 11.5, color: C.muted }}>{c.kind} contact</T>
          </View>
          {c.phone ? (
            <Pressable accessibilityRole="link" accessibilityLabel={`Call ${c.name}`} onPress={() => void Linking.openURL(`tel:${c.phone!.replace(/\s/g, '')}`)} style={st.pcall}>
              <Icon name="phone" size={14} color={C.limeInk} />
              <T w={700} style={{ fontSize: 12, color: C.limeInk }}>
                {c.phone}
              </T>
            </Pressable>
          ) : null}
        </View>
      ))}
    </>
  );
}

/** Office note for the engineer: red when marked important (prototype impBanner). */
export function OfficeNote({ v }: { v: Visit }) {
  const n = (v.job.officeNotesForEngineer || '').trim();
  const sn = (v.scheduleNote || '').trim();
  return (
    <>
      {n ? (
        v.job.engineerNoteImportant ? (
          <View style={st.pimp}>
            <Icon name="alert" size={17} color="#8E2424" />
            <View style={{ flex: 1 }}>
              <T w={700} style={{ fontSize: 12.5, color: '#8E2424' }}>
                Important
              </T>
              <T style={{ fontSize: 12.5, color: '#8E2424' }}>{n}</T>
            </View>
          </View>
        ) : (
          <View style={st.pnote}>
            <T w={700} style={{ fontSize: 11.5, color: C.muted }}>
              Note from the office
            </T>
            <T style={{ fontSize: 12.5 }}>{n}</T>
          </View>
        )
      ) : null}
      {sn ? (
        <View style={st.pnote}>
          <T w={700} style={{ fontSize: 11.5, color: C.muted }}>
            Visit note
          </T>
          <T style={{ fontSize: 12.5 }}>{sn}</T>
        </View>
      ) : null}
    </>
  );
}

export function SiteInfo({ v }: { v: Visit }) {
  const s = v.job.site;
  const rows: [string, string | null | undefined][] = [
    ['Access', s.accessNotes],
    ['Parking', s.parkingNotes],
    ['Keys', s.keysLocation],
    ['Opening hours', s.openingHours],
  ];
  const L = rows.filter((r) => r[1]);
  if (!L.length && !s.inductionRequired) return null;
  return (
    <View style={st.pnote}>
      {s.inductionRequired ? (
        <T w={700} style={{ fontSize: 12.5, color: C.amberInk }}>
          Site induction required
        </T>
      ) : null}
      {L.map(([k, val]) => (
        <T key={k} style={{ fontSize: 12.5 }}>
          <T w={700} style={{ fontSize: 12.5, color: C.head }}>
            {k}:{' '}
          </T>
          {val}
        </T>
      ))}
    </View>
  );
}

export const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  ptb2: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 46,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#E3E5DF',
    backgroundColor: '#F2F3EF',
    paddingHorizontal: 8,
  },
  run: { borderColor: '#3F6E18', backgroundColor: '#F7FBF1' },
  open: { backgroundColor: C.card, borderColor: C.line },
  em: { backgroundColor: '#E6F2D6', borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2 },
  paddr: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  pcon: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  pcall: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingHorizontal: 10, borderRadius: 10, backgroundColor: C.limeSoft },
  pimp: { flexDirection: 'row', gap: 8, backgroundColor: C.redSoft, borderWidth: 1, borderColor: C.redLine, borderRadius: 12, padding: 10 },
  pnote: { backgroundColor: C.soft, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, gap: 2 },
});
