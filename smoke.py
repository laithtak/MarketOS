from playwright.sync_api import sync_playwright
import subprocess,os,json,secrets
pw=secrets.token_hex(20)
users={k:dict(role=k,password=pw) for k in ['editor','reviewer']}
p=subprocess.Popen(['node','server.mjs'],env=dict(os.environ,USERS=json.dumps(users),DB=':memory:'),stdout=subprocess.PIPE)
try:
 assert p.stdout.readline()
 with sync_playwright() as w:
  b=w.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
  def page(role,width):
   a=b.new_page(http_credentials=dict(username=role,password=pw),viewport=dict(width=width,height=840))
   a.set_default_timeout(10000)
   a.on('pageerror',lambda error:print(error))
   a.goto('http://127.0.0.1:3000/')
   return a
  a=page('editor',390)
  a.click('#new')
  for k,v in dict(title='Pilot',audience='CTOs',offer='Demo',channel='Email',budget='40').items():a.fill('[name='+k+']',v)
  a.click('#create button:last-child')
  a.fill('#copy','Test <script>alert(1)</script>')
  a.click('#submit button:text("Submit")')
  a.wait_for_selector('text=Waiting for an independent')
  r=page('reviewer',1200)
  assert r.locator('#new').is_hidden()
  r.click('#approve button')
  r.fill('[name=proof]','ref')
  r.click('#launch button')
  r.fill('[name=account]','Acme')
  r.fill('[name=value]','500')
  r.click('#add button')
  r.select_option('select[name=stage]','Won')
  r.click('#move-0 button')
  r.wait_for_selector('#metrics div:nth-child(2) strong:text("$500")')
  a.reload()
  a.wait_for_selector('select[name=stage]')
  assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
  a.click('summary')
  for k,v in dict(impressions='1000',clicks='50',conversions='5',spend='100').items():
   a.fill('[name='+k+']',v)
  a.click('#measure button')
  a.wait_for_selector('text=$20.00')
  a.click('#variant button')
  a.wait_for_selector('#copy')
  assert a.input_value('#copy')=='Test <script>alert(1)</script>'
  assert not a.locator('#launch').count()
  print('Browser flow passed')
finally:p.terminate()
