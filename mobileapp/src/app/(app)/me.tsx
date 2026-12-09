import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Badge, Btn, Muted, Sec, Sheet } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { listOf } from '@/lib/catalogue';
import { useData } from '@/lib/data';
import { daysTo, dmy } from '@/lib/format';
import { C } from '@/lib/theme';

const exp = (d?: string, kind: 'lic' | 'eq' = 'lic'): ['ok' | 'warn' | 'bad' | '', string] => {
  if (!d) return ['', kind === 'lic' ? 'No expiry' : ''];
  const n = daysTo(d);
  if (n === null) return ['', d];
  const word = kind === 'lic' ? ['Expired', 'Expires'] : ['Inspection overdue', 'Inspection due'];
  return n < 0 ? ['bad', `${word[0]} ${dmy(d)}`] : n <= 60 ? ['warn', `${word[1]} ${dmy(d)}`] : ['ok', `${word[1]} ${dmy(d)}`];
};

function Acc({ title, n, open, onToggle, children, summary }: { title: string; n: number; open: boolean; onToggle: () => void; children: ReactNode; summary?: ReactNode }) {
  return (
    <Sec>
      <Pressable onPress={onToggle} style={s.pacc} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T w={700} style={{ fontSize: 13.5, color: C.head }}>
            {title}
          </T>
          <Badge n={n} />
        </View>
        <T style={{ color: C.muted }}>{open ? '▴' : '▾'}</T>
      </Pressable>
      {open ? children : summary}
    </Sec>
  );
}

const ExpTag = ({ c, t }: { c: string; t: string }) =>
  t ? (
    <View style={[s.pexp, c === 'bad' ? { backgroundColor: '#FCEBEA' } : c === 'warn' ? { backgroundColor: '#FFF2DD' } : null]}>
      <T w={700} style={{ fontSize: 11.5, color: c === 'bad' ? '#A92F2F' : c === 'warn' ? '#8A5208' : '#1C6B3D' }}>
        {t}
      </T>
    </View>
  ) : null;

export default function Me() {
  const { user, signOut } = useAuth();
  const d = useData();
  const { me, loadMe } = d;
  const [open, setOpen] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const e = me?.engineer;
  const lic = listOf(e?.qualsJson, ['exp', 'expires', 'expiry', 'expiresAt', 'expiryDate', 'due']);
  const eq = listOf(e?.kitJson, ['due', 'inspectionDue', 'nextInspection', 'exp', 'expires']);
  const stock = (me?.vanStock || []).filter((r) => r.qty > 0);
  const nBad = lic.filter((l) => exp(l.date)[0] === 'bad').length;
  const nWarn = lic.filter((l) => exp(l.date)[0] === 'warn').length;
  const tog = (k: string) => setOpen(open === k ? null : k);
  const linked = !!user?.engineerId;
  const color = linked ? e?.avatarColor || user?.avatarColor : user?.avatarColor;

  return (
    <Screen tabs>
      <View style={s.pmeh}>
        <View style={[s.av, { backgroundColor: color || C.limeDeep }]}>
          <T w={700} style={{ color: '#fff', fontSize: 17 }}>
            {user?.initials || '?'}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T w={700} style={{ fontSize: 17, color: C.head }}>
            {user?.name}
          </T>
          <T style={{ fontSize: 12, color: C.muted }}>
            {linked ? 'Engineer' : user?.role ? user.role.charAt(0) + user.role.slice(1).toLowerCase() : ''}
            {linked && e?.vanReg ? ` · Van ${e.vanReg}` : ''}
          </T>
        </View>
      </View>

      <Sec>
        <T w={700} style={{ fontSize: 13.5, color: C.head }}>
          Account
        </T>
        <View style={s.pacct}>
          <T style={{ width: 76, color: C.muted, fontSize: 13 }}>Username</T>
          <T w={700} style={{ flex: 1, fontSize: 13, color: C.head }} numberOfLines={1}>
            {user?.email}
          </T>
        </View>
        <View style={s.pacct}>
          <T style={{ width: 76, color: C.muted, fontSize: 13 }}>Password</T>
          <T w={700} style={{ flex: 1, fontSize: 13, color: C.head }}>
            ••••••••
          </T>
        </View>
        <Muted>The office manages your login. Ask them to reset your password.</Muted>
      </Sec>

      {d.canPickEngineer ? (
        <Sec>
          <T w={700} style={{ fontSize: 13.5, color: C.head }}>
            Schedule shown
          </T>
          <Muted>You are not set up as an engineer, so you can view any engineer&apos;s day.</Muted>
          <Btn size="sm" label={e ? e.name : 'Choose an engineer'} icon="users" onPress={() => setPick(true)} style={{ alignSelf: 'flex-start' }} />
        </Sec>
      ) : null}

      {e ? (
        <>
          <Acc
            title="Licences and qualifications"
            n={lic.length}
            open={open === 'lic'}
            onToggle={() => tog('lic')}
            summary={
              lic.length ? (
                <T style={{ fontSize: 12.5, color: C.muted }}>
                  {nBad ? <T w={700} style={{ fontSize: 12.5, color: C.redInk }}>{`${nBad} expired · `}</T> : null}
                  {nWarn} expiring soon
                </T>
              ) : (
                <Muted>None recorded.</Muted>
              )
            }>
            {lic.length ? (
              lic.map((l, i) => {
                const [c, t] = exp(l.date);
                return (
                  <View key={i} style={s.plic}>
                    <T w={700} style={{ fontSize: 13.5, color: C.head }}>
                      {l.name}
                    </T>
                    {l.no ? <Muted>No. {l.no}</Muted> : null}
                    <ExpTag c={c} t={t} />
                  </View>
                );
              })
            ) : (
              <Muted>None recorded.</Muted>
            )}
          </Acc>
          <Acc title="Van equipment" n={eq.length} open={open === 'eq'} onToggle={() => tog('eq')}>
            {eq.length ? (
              eq.map((q, i) => {
                const [c, t] = exp(q.date, 'eq');
                return (
                  <View key={i} style={s.plic}>
                    <T w={700} style={{ fontSize: 13.5, color: C.head }}>
                      {q.name}
                    </T>
                    <Muted>Serial {q.serial || '–'}</Muted>
                    <ExpTag c={c} t={t} />
                  </View>
                );
              })
            ) : (
              <Muted>None recorded.</Muted>
            )}
          </Acc>
          <Acc title="Van stock" n={stock.length} open={open === 'vs'} onToggle={() => tog('vs')}>
            {stock.length ? (
              stock.map((r) => (
                <View key={r.id} style={s.pmat}>
                  <T style={{ flex: 1, fontSize: 13 }}>{r.name}</T>
                  <T w={700} style={{ fontSize: 13, color: C.head }}>
                    {r.qty}
                  </T>
                </View>
              ))
            ) : (
              <Muted>Nothing on the van.</Muted>
            )}
          </Acc>
        </>
      ) : null}

      <Btn
        label="Sign out"
        size="big"
        style={{ marginTop: 12 }}
        busy={busy}
        onPress={async () => {
          setBusy(true);
          await signOut();
        }}
      />

      <Sheet
        visible={pick}
        title="Whose schedule?"
        search
        value={String(e?.id || '')}
        options={d.engineers.map((x) => ({ v: String(x.id), l: x.name, sub: x.vanReg ? `Van ${x.vanReg}` : undefined, c: x.avatarColor }))}
        onClose={() => setPick(false)}
        onPick={(v) => {
          setPick(false);
          d.setViewEngineerId(Number(v));
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  pmeh: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14, marginTop: 6 },
  av: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  pacct: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line2 },
  pacc: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  plic: { gap: 5, paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line2 },
  pexp: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, backgroundColor: '#E3F4EA' },
  pmat: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: C.line2 },
});
