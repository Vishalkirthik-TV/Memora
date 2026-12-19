import { useEffect, useState } from 'react';
import { Alert, BackHandler, Clipboard, Image, KeyboardAvoidingView, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { portraitHelp, types, useCircle, type Call, type CircleFlow, type Profile as ProfileData } from '../../shared/useCircle';
import { request, type LocalAccount } from '../features/cloud';
import { Button, Body, Field, Icon, Notice, Section, Title } from '../ui/controls';
import { useTheme } from '../ui/theme';
import { SharedDirectory } from './SharedDirectory';

function Option({ title, hint, icon, onPress }: {
  title: string; hint?: string; icon?: 'heart-outline' | 'people-outline'; onPress: () => void;
}) {
  const t = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) =>
    [s.option, { backgroundColor: pressed ? t.recessed : t.surface, borderColor: t.line }]}>
    {icon && <View style={[s.symbol, { backgroundColor: icon === 'heart-outline' ? t.peach : t.sage }]}>
      <Icon name={icon} color={icon === 'heart-outline' ? t.peachText : t.sageText} size={26} /></View>}
    <View style={{flex:1, gap:4}}><Text style={[s.strong,{color:t.text}]}>{title}</Text>
      {hint && <Text style={[s.hint,{color:t.muted}]}>{hint}</Text>}</View>
    <Icon name="chevron-forward" color={t.muted} size={19} />
  </Pressable>;
}

function Fields({ f }: { f: CircleFlow }) {
  const t = useTheme();
  const [pickDate, setPickDate] = useState(false);
  const url = f.state?.profile.photoUrl;
  async function choose() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing:true, aspect:[1,1], quality:0.82,
      });
      if (result.canceled) return;
      const file = new File(result.assets[0].uri);
      if (file.size > 8 * 1024 * 1024) throw new Error('Choose a photo smaller than 8 MB.');
      const upload = () => file.bytes().then(bytes => f.upload(bytes, result.assets[0].mimeType || 'image/jpeg'))
        .catch(() => f.setError('Please choose another photo.'));
      if (f.editing) Alert.alert('Replace your profile photo?', 'This saves immediately for your Care Circle.',
        [{ text:'Cancel' }, { text:'Replace', onPress: () => void upload() }]);
      else await upload();
    } catch (err) { f.setError(err instanceof Error ? err.message : 'Please choose another photo.'); }
  }
  return <>
    <Pressable accessibilityRole="button" onPress={choose} style={[s.option,{backgroundColor:t.surfaceSecondary,borderColor:t.line}]}>
      {url ? <Image style={s.photo} source={{uri:url}} /> :
        <View style={[s.photo, s.center, {backgroundColor:t.peach}]}><Icon name="camera-outline" color={t.peachText} size={29} /></View>}
      <View style={{flex:1, gap:4}}><Text style={[s.strong,{color:t.text}]}>{url ? 'Change photo' : 'Choose profile photo'}</Text>
        <Text style={[s.hint,{color:t.muted}]}>Required · One face</Text></View>
    </Pressable>
    <Text style={[s.hint,{color:t.muted}]}>{portraitHelp}</Text>
    <Section>Your name</Section>
    <Field accessibilityLabel="Your name" value={f.form.name} placeholder="Full name" maxLength={80}
      onChangeText={name => f.change({name})} />
    <Section>Birthday</Section>
    <Option title={f.form.birthday || 'Choose your birthday'} onPress={() => setPickDate(true)} />
    {pickDate && <DateTimePicker value={new Date((f.form.birthday || '1970-01-01') + 'T12:00:00')}
      maximumDate={new Date()} minimumDate={new Date(1900,0,1)} mode="date" onChange={(_,date) => {
        setPickDate(false);
        if (date) f.change({birthday:[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')});
      }} />}
    <Section>{f.isPatient ? 'Relation' : 'Relation to patient'}</Section>
    <Field accessibilityLabel="Relation" placeholder="e.g. Daughter" maxLength={80} value={f.form.relation}
      onChangeText={relation => f.change({relation})} />
    {!f.isPatient && <>
      <Section>Phone with country code</Section>
      <Field accessibilityLabel="Phone with country code" keyboardType="phone-pad" maxLength={48}
        value={f.form.phone} placeholder="+91 98765 43210" onChangeText={phone => f.change({phone})} />
    </>}
  </>;
}

function Manage({ f, home }: { f: CircleFlow; home: () => void }) {
  const t = useTheme();
  const { profile, invitation, members } = f.state!;
  const expired = invitation && Date.parse(invitation.expiresAt) <= Date.now();
  function copy(text: string) {
    Clipboard.setString(text);
    f.setNotice('Copied to clipboard.');
  }
  return <>
    <View style={[s.row, { flexWrap:'wrap' }]}>
      {profile.photoUrl && <Image style={s.photo} source={{ uri:profile.photoUrl }} />}
      <View style={{flex:1}}><Section>{profile.name}</Section>
        <Body>{[profile.relation, profile.birthday].filter(Boolean).join(' · ')}</Body></View>
    </View>
    <Button label={f.complete ? 'Edit profile' : 'Set up my profile'} variant="secondary" onPress={() => f.open('edit')} />
    {invitation && <View style={[s.card,{backgroundColor:t.surfaceSecondary}]}>
      <Section>{expired ? 'Invitation expired' : invitation.paused ? 'Invitations paused' : 'Invite caregivers'}</Section>
      <Body>Anyone with the link or code can join immediately. Share it privately.</Body>
      {!expired && !invitation.paused && <>
        <Text selectable style={[s.code,{color:t.text}]}>{invitation.code}</Text>
        <Button label="Copy code" variant="secondary" onPress={() => copy(invitation.code)} />
        <Button label="Copy invite link" variant="secondary" onPress={() => copy(invitation.link)} />
        <Button label="Share invitation" icon="share-outline" onPress={() => {
          void Share.share({message:'Join my NeoMemory Care Circle\n' + invitation.link + '\nJoin code · ' + invitation.code})
            .catch(() => f.setError('Could not open sharing. Copy the code instead.'));
        }} />
        <Body>Expires {new Date(invitation.expiresAt).toLocaleDateString()}</Body>
      </>}
      {!expired && <Button label={invitation.paused ? 'Resume invitations' : 'Pause invitations'} variant="secondary"
        onPress={() => f.manage('/invite', {action: invitation.paused ? 'resume' : 'pause'})} />}
      <Button label="New link and code" variant="secondary" onPress={() => Alert.alert('Replace invitation?',
        'The old link and code will stop working.', [{text:'Cancel'}, {text:'Replace',onPress:() => void f.manage('/invite',{action:'regenerate'})}])} />
    </View>}
    {f.complete && <>
      <Section>{invitation ? 'Caregivers' : 'Your circles'}</Section>
      {!members.length && <Body>{invitation ? 'New requests will appear here.' : 'No active circles yet. Ask the patient to approve your request or use an invitation.'}</Body>}
      {members.map(m => <View key={m.id} style={[s.card,{backgroundColor:t.surfaceSecondary}]}>
        <Section>{m.name}</Section>
        <Body>{[m.relation,m.careType,m.phone,m.status].filter(Boolean).join(' · ')}</Body>
        {invitation ? <>
          {m.status === 'pending' && <Button label="Approve" onPress={() => f.manage('/members',{id:m.id,approve:true})} />}
          <Button label="Remove" variant="danger" onPress={() => Alert.alert('Remove ' + m.name + '?',
            'They will lose access. Replace your link and code to prevent them from rejoining with an old invite.', [{text:'Cancel'}, {text:'Remove',onPress:() => void f.manage('/members',{id:m.id,approve:false})}])} />
        </> : m.status === 'active' && <Button label="Open circle" onPress={() => { f.select(m.id); f.open('home'); }} />}
      </View>)}
      <Button label="Refresh circle" variant="secondary" onPress={() => f.manage('')} />
      {!invitation && <Button label="Join a circle" onPress={() => f.open('join')} />}
    </>}
    {(profile.role !== 'caregiver' || !f.complete) && <Button label="Return to my profile" onPress={home} />}
  </>;
}

export function CircleScreen({ account, invite, clearInvite, onHome, signOut }: {
  account: LocalAccount; invite: string; clearInvite: () => void; onHome: (profile: ProfileData) => void; signOut: () => void;
}) {
  const t = useTheme();
  const call: Call = (path, body, mime) => request('/api/circle' + path, account.token, body === undefined ? {} : {
    method:'POST', headers: mime ? {'Content-Type':mime} : {}, body: mime ? body as Uint8Array<ArrayBuffer> : JSON.stringify(body),
  });
  const f = useCircle(call, invite, clearInvite, true);
  const {screen, form, busy, state} = f;
  const home = () => state && onHome(state.profile);
  useEffect(() => {
    const profile = state?.profile;
    if (profile?.role === 'caregiver' && profile.setup === 'complete' &&
        (account.user.setup !== 'complete' || account.user.displayName !== profile.name)) onHome(profile);
  }, [state?.profile, account.user.setup, account.user.displayName]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy && (f.progress > 1 || screen === 'join' || f.editing)) void f.back();
      else if (!busy && screen === 'manage' && state?.profile.role !== 'caregiver') home();
      else if (!busy && screen === 'home') f.open('manage');
      return true;
    });
    return () => sub.remove();
  });
  const directory = state?.profile.role === 'caregiver' && screen === 'home' && f.selected;
  const management = screen === 'manage' || (screen === 'home' && !directory);
  return <SafeAreaView style={{flex:1,backgroundColor:t.background}}>
    <KeyboardAvoidingView style={{flex:1}} behavior="padding">
      <ScrollView key={screen} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <View style={[s.row,{justifyContent:'space-between'}]}>
          <Image source={t.dark ? require('../../assets/neomemory-logo-dark.png') : require('../../assets/neomemory-logo.png')}
            resizeMode="contain" style={{width:138,height:48}} />
          <Pressable disabled={busy} accessibilityRole="button" onPress={signOut} hitSlop={10}>
            <Text style={[s.hint,{color:t.accent,fontWeight:'700'}]}>Sign out</Text></Pressable>
        </View>
        <View pointerEvents={busy ? 'none' : 'auto'} style={[s.card, {backgroundColor:t.surface,borderColor:t.line,borderWidth:1}]}>
          {f.progress > 0 && <View style={s.row}>
            <View style={[s.symbol,{backgroundColor:t.peach}]}><Icon name="heart-outline" size={25} color={t.peachText} /></View>
            <View style={{flex:1,gap:7}}><Text style={[s.hint,{color:t.muted}]}>Step {f.progress} of {f.steps.length}</Text>
              <View style={s.row}>{f.steps.map((step,i) => <View key={step} style={{height:5,borderRadius:9,flex:1,
                backgroundColor:i<f.progress ? t.accent : t.recessed}} />)}</View>
            </View>
          </View>}
          <Title>{directory ? directory.name + '’s circle' : management ? 'Your Care Circle' : f.title}</Title>
          {!directory && !!f.subtitle && <Body>{f.subtitle}</Body>}
          {screen === 'role' && <>
            <Option title="Patient" hint="I want support in my daily life." icon="heart-outline" onPress={() => f.choose('patient')} />
            <Option title="Caregiver" hint="I’m here to support someone." icon="people-outline" onPress={() => f.choose('caregiver')} />
          </>}
          {screen === 'type' && types.map(careType =>
            <Option key={careType} title={careType} onPress={() => f.go('details',{...form,careType})} />)}
          {screen === 'details' && <Fields f={f} />}
          {(screen === 'link' || screen === 'join') && (f.patient ? <>
            <Section>Join {f.patient}’s Care Circle</Section>
            <Button label="Use another invitation" variant="secondary" onPress={() => f.change({destination:''})} />
          </> : <>
            <Section>Patient email or join code</Section>
            <Field accessibilityLabel="Patient email or join code" value={form.destination} autoCapitalize="none"
              placeholder="Email, code or invite link" maxLength={254} onChangeText={destination => f.change({destination})} />
            <Body>A valid invitation connects you immediately. An email request needs patient approval.</Body>
          </>)}
          {screen === 'review' && <>
            {state?.profile.photoUrl && <Image style={[s.photo,{alignSelf:'center'}]} source={{uri:state.profile.photoUrl}} />}
            <Section>{form.name}</Section>
            <Body>{[f.isPatient ? 'Patient' : 'Caregiver', !f.isPatient && form.careType, form.relation, form.birthday,
              !f.isPatient && form.phone, !f.isPatient && !f.editing && (f.patient || form.destination)].filter(Boolean).join('\n')}</Body>
          </>}
          {management && state && <Manage f={f} home={home} />}
          {directory && <SharedDirectory key={directory.id} circle={directory.id} token={account.token} settings={() => f.open('manage')} />}
          {!!f.error && <Notice>{f.error}</Notice>}
          {!!f.notice && <Notice>{f.notice}</Notice>}
          {busy && <Body>Please wait…</Body>}
          {screen === 'loading' && !!f.error && <Button label="Try again" onPress={f.load} />}
          {['details','link','join','review'].includes(screen) && <Button disabled={busy} label={f.action} onPress={f.next} />}
          {(f.progress > 1 || screen === 'join' || f.editing) && <Button label="Back" variant="secondary" onPress={f.back} />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  content:{padding:18,gap:20,paddingBottom:54,width:'100%',maxWidth:580,alignSelf:'center'},
  card:{gap:16,padding:19,borderRadius:25}, row:{flexDirection:'row',alignItems:'center',gap:10},
  option:{flexDirection:'row',alignItems:'center',padding:15,borderRadius:18,gap:12,borderWidth:1},
  strong:{fontSize:18,fontWeight:'700'},hint:{fontSize:15,lineHeight:21},
  symbol:{width:46,height:46,borderRadius:16,alignItems:'center',justifyContent:'center'},
  photo:{width:74,height:74,borderRadius:37},center:{alignItems:'center',justifyContent:'center'},
  code:{fontSize:26,fontWeight:'700',letterSpacing:2,textAlign:'center'},
});
