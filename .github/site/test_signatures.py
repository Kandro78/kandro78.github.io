"""Offline release-to-scanner regression tests. No real uploads or credentials."""
import io,hashlib,zipfile,unittest,contextlib
import discovery,signatures as sig

class ReleaseScanner(unittest.TestCase):
    def setUp(self):
        self.db={}
        self.state={'done':[],'retry':[],'since':{}}
        self.data=[dict(key='hub',repo='Hub',nexus='',steam='')]
        self.rows=[('mods/FogLights/FogLights.dll',50,'a'*64),('mods/manifest.json',60,'b'*64),
                   ('BepInEx/core/Loader.dll',734,'c'*64),('README.txt',84,'d'*64)]

    def test_package_checks_and_coverage(self):
        rows=[('Mods/Test/mod.manifest',80,'a'*64),('Mods/Test/Data/base.pak',90000000,'b'*64),
              ('Mods/Test/Data/optional.pak',100,'c'*64),('Other/Data/extra.pak',20,'d'*64)]
        key='kcd2-test'
        sig.add(self.db,key,'1.0',rows)
        base,files=self.db[key]['1.0'][0][3][0]
        self.assertEqual(base,'mods/test')
        self.assertIn(['data/base.pak',90000000,'b'*64],files)
        self.assertIn(['../../other/data/extra.pak',20,'d'*64],files)
        self.assertEqual(sig.inventory_coverage(self.db),(1,0))
        sig.add(self.db,key,'1.0',rows[:1])
        self.assertEqual(len(self.db[key]['1.0'][0][3]),2)
        mods=[dict(key=key,version='1.0')]
        self.assertEqual(sig.coverage(self.db,mods),[])
        sig.add(self.db,key,'2.0',rows)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(sig.coverage(self.db,mods),[key])
            self.assertEqual(sig.coverage({},mods),[key])

    def nexus(self,version,uid,category='main'):
        return dict(version=version,category=category,id=uid,file=dict(name='Fog Lights',id='84'),
                    manifest_url='https://mod-file-manifests.nexusmods.com/sample')

    def test_new_mod_retry_and_fast_updates(self):
        x=dict(affiliation='owner',file_count=1,mod=dict(status='published',adult_content=False,
            name='Fog Lights',game_scoped_id='7',game=dict(id='65',name='Test Game',domain_name='testgame')))
        def refresh(row,items):items[0].update(version='1.0',nexusStatus='published')
        discovery.add_nexus(self.data,x,refresh)
        m=self.data[1]
        one=self.nexus('1.0',1)
        def jobs(versions):return list(sig.nexus_jobs(m['key'],versions[0],versions,self.db,self.state))
        self.assertTrue(sig.needs_scan(m,self.db,self.state))
        def unavailable(*a):raise ValueError('missing manifest')
        with contextlib.redirect_stdout(io.StringIO()):
            sig.process(self.db,self.state,jobs([one]),unavailable)
        self.assertTrue(sig.needs_scan(m,self.db,self.state))
        sig.process(self.db,self.state,jobs([one]),lambda *args:self.rows)
        self.assertFalse(sig.needs_scan(m,self.db,self.state))
        self.assertEqual(jobs([one]),[])
        newer=[self.nexus('1.2',3),self.nexus('1.1',2,'old_version'),self.nexus('1.0',1,'old_version')]
        sig.process(self.db,self.state,jobs(newer),lambda *args:self.rows)
        self.assertEqual(set(self.db[m['key']]),{'1.0','1.1','1.2'})
        self.assertEqual({f[0] for f in self.db[m['key']]['1.0']},{'foglights.dll','manifest.json'})
        self.assertEqual(len(jobs([self.nexus('1.2',4)])),1)

    def test_github_discovery_and_zip(self):
        repo=dict(id=14,name='FogLights-mod')
        release=dict(tag_name='v2.0',published_at='2026-01-03T00:00:00Z',assets=[
            dict(id=45,state='uploaded',name='FogLights.zip',size=555,browser_download_url='https://github.com/Kandro78/FogLights-mod/releases/download/v2.0/FogLights.zip')])
        discovery.add_github(self.data,repo,release)
        m=self.data[1]
        def jobs():return list(sig.github_jobs(m,[release,dict(release,prerelease=True)],release,self.db,self.state))
        content=io.BytesIO()
        with zipfile.ZipFile(content,'w') as archive:
            archive.writestr('Data/FogLights.esp',b'a'*80)
            archive.writestr('Data/FogLights.ini',b'custom')
            archive.writestr('Data/empty.txt',b'')
            archive.writestr('BepInEx/core/Bogus.dll',b'd'*80)
        self.assertEqual(len(jobs()),1)
        sig.process(self.db,self.state,jobs(),lambda *args:sig.zip_rows(content))
        marker=self.db[m['key']]['2.0'][0]
        self.assertEqual(marker[:3],['foglights.esp',80,hashlib.sha256(b'a'*80).hexdigest()])
        self.assertEqual(len(marker[3][0][1]),3)
        bad=io.BytesIO()
        with zipfile.ZipFile(bad,'w') as archive:archive.writestr('../outside.exe',b'c'*80)
        with self.assertRaises(ValueError):sig.zip_rows(bad)
        self.assertEqual(jobs(),[])
        release['assets'][0]['id']=46
        self.assertEqual(len(jobs()),1)
        with self.assertRaises(ValueError):sig.download_zip(None,dict(size=50,repo='test',url='https://example.com/abc.zip'))

    def test_workshop_integrity(self):
        item=dict(publishedfileid='3832015651',hcontent_file='44',time_updated=100,file_size='80',
                  creator=discovery.STEAM_OWNER,result=1,visibility=0,consumer_app_id=65)
        record=dict(app='65',content='44',updated=100,version='1.3.0',files=[['kandro78-cheatmenu.zip',80,'a'*64]])
        v,rows=sig.workshop_package(item,record)
        sig.add(self.db,'brotato-cheatmenu',v,rows)
        self.assertEqual(sig.inventory_coverage(self.db),(1,1))
        self.assertIsNone(sig.workshop_package(item,dict(record,content='43')))
        self.assertIsNone(sig.workshop_package(dict(item,file_size=81),record))
        self.assertIsNone(sig.workshop_package(item,dict(record,updated=99)))
        self.assertIsNone(sig.workshop_package(item,dict(record,app='66')))
        for change in (dict(visibility=2),dict(banned=True),dict(creator='other'),dict(result=9)):
            self.assertIsNone(sig.workshop_package(dict(item,**change),record))
        invalid=dict(record,files=[['../outside.dat',80,'a'*64]])
        self.assertIsNone(sig.workshop_package(item,invalid))

    def test_clean_runner_download(self):
        import steam_cloud as cloud,tempfile
        from pathlib import Path
        item=dict(publishedfileid='12345',result=1,creator=discovery.STEAM_OWNER,visibility=0,
                  consumer_app_id=65,hcontent_file='44',time_updated=1800000000)
        body=b'{"version_number":"v2.5.0"}'
        item['file_size']=len(body)
        self.assertTrue(cloud.wanted(item,self.state,100))
        for change in (dict(visibility=3),dict(creator='other'),dict(banned=True),dict(consumer_app_id='x')):
            self.assertFalse(cloud.wanted(dict(item,**change),self.state,100))
        with tempfile.TemporaryDirectory(dir='.') as tmp:
            root=Path(tmp).resolve()
            folder=root/'content/65/12345'
            folder.mkdir(parents=True)
            (folder/'manifest.json').write_bytes(body)
            (root/'appworkshop_65.acf').write_text('"WorkshopItemsInstalled" { "12345" { "manifest" "44" "size" "'+str(len(body))+'" "timeupdated" "1800000000" } }')
            entry=cloud.inventory(root,item)
            self.assertEqual(entry['version'],'2.5.0')
            with self.assertRaises(ValueError):cloud.inventory(root,dict(item,hcontent_file='55'))
            (folder/'manifest.json').write_bytes(body[:-1])
            with self.assertRaises(ValueError):cloud.inventory(root,item)
        row=sig.workshop_input(cloud.encode({'12345':entry}))['12345']
        mod=dict(key='s65-ws12345',steamOK=True,version='Workshop')
        jobs=[]
        sig.queue_workshop(mod,item,None,row,self.db,self.state,jobs,100)
        sig.process(self.db,self.state,jobs,lambda _,r:r)
        self.assertEqual(mod['version'],'2.5.0')
        self.assertFalse(cloud.wanted(item,self.state,200))
        newer=dict(item,hcontent_file='77')
        self.assertTrue(cloud.wanted(newer,self.state,200))
        jobs=[]
        sig.queue_workshop(mod,newer,None,dict(content='77',unavailable=True),self.db,self.state,jobs,200)
        self.assertFalse(jobs)
        self.assertFalse(cloud.wanted(newer,self.state,201))
        self.assertTrue(cloud.wanted(newer,self.state,90000))
        sig.queue_workshop(mod,newer,dict(entry,content='77'),None,self.db,self.state,jobs,300)
        self.assertEqual(len(jobs),1)

    def test_signed_workshop_isolation(self):
        import steam_cloud as cloud,base64,os,tempfile
        from pathlib import Path
        from unittest.mock import patch
        from subprocess import DEVNULL
        item=dict(publishedfileid='12345',result=1,creator=discovery.STEAM_OWNER,visibility=0,
                  consumer_app_id=65,hcontent_file='44',time_updated=1800000000,file_size=50)
        with tempfile.TemporaryDirectory(dir='.') as tmp:
            path=Path(tmp).resolve()
            config=path/'config/config.vdf'
            fake=base64.b64encode(b'test fixture').decode()
            def execute(args,**kw):
                self.assertEqual(config.read_bytes(),b'test fixture')
                self.assertNotIn(fake,args)
                self.assertNotIn('STEAM_CONFIG',kw['env'])
                self.assertNotIn('GITHUB_OUTPUT',kw['env'])
                for stream in ['stdin','stdout','stderr']:self.assertEqual(kw[stream],DEVNULL)
                raise TimeoutError()
            with patch.object(cloud.subprocess,'run',execute):
                with self.assertRaises(TimeoutError):cloud.download(path,[item],('fixture',fake))
            self.assertFalse(config.exists())
            with patch.dict(os.environ,dict(REQUESTED_ITEMS='{"12345":"44"}')), \
                patch.object(cloud.release_watch,'details',return_value=[dict(item,hcontent_file='45'),dict(item,visibility=2)]), \
                patch.object(cloud,'download') as mock:
                cloud.run(True)
                mock.assert_not_called()
        with self.assertRaises(ValueError):cloud.requested_items('{"12345":"+quit"}')

    def test_workshop_discovery(self):
        item=dict(publishedfileid='12345',result=1,creator=discovery.STEAM_OWNER,visibility=0,
                  title='Fog Lights',consumer_app_id=65,time_updated=1700000000)
        discovery.add_steam(self.data,item,'Test Game')
        self.assertEqual(self.data[1]['steam'],discovery.STEAM_URL+'12345')
        self.assertEqual(self.data[1]['version'],'Workshop')
        import json,zlib,base64
        item.update(hcontent_file='501',time_updated=1234567890,file_size=150)
        record=dict(app='65',content='501',updated=1234567890,version='Workshop 1234567890',
                    files=[['custom/foo.weird',90,'a'*64],['custom/addon.weird',60,'b'*64]])
        packed=base64.b64encode(zlib.compress(json.dumps({'12345':record}).encode())).decode()
        version,rows=sig.workshop_package(item,sig.workshop_input('z:'+packed)['12345'])
        key=self.data[1]['key']
        jobs=[['workshop',key,version,'w:12345:501',rows]]
        sig.process(self.db,self.state,jobs,lambda platform,r:r)
        self.assertEqual(self.db[key][version][0][0],'foo.weird')
        self.assertEqual(sig.inventory_coverage(self.db),(1,0))
        sig.process(self.db,self.state,jobs,lambda *a:self.fail('duplicate'))
        self.assertFalse(self.state['retry'])

if __name__=='__main__':unittest.main()
