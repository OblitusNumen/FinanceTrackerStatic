"""Public CBR rates only. Run at build time or in GitHub Actions."""
import json, math, sys, time
from datetime import datetime
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree
from zoneinfo import ZoneInfo

def fetch():
    today = datetime.now(ZoneInfo('Europe/Moscow')).date()
    url = 'https://www.cbr.ru/scripts/XML_daily.asp?date_req=' + today.strftime('%d/%m/%Y')
    with urlopen(url, timeout=25) as response:
        root = ElementTree.fromstring(response.read())
    day = datetime.strptime(root.attrib['Date'], '%d.%m.%Y').date()
    rates = {x.findtext('CharCode'): float(x.findtext('Value').replace(',', '.')) / int(x.findtext('Nominal'))
             for x in root.findall('Valute')}
    if not {'USD','EUR','CNY'} <= rates.keys() or day > today or not all(math.isfinite(x) and x > 0 for x in rates.values()):
        raise ValueError('Invalid rate table')
    return {'date': day.isoformat(), 'rates': rates}

if __name__ == '__main__':
    target = Path(sys.argv[1])
    for attempt in range(3):
        try:
            result = fetch()
            break
        except Exception:
            if attempt == 2:
                raise
            time.sleep(3)
    target.write_text(json.dumps(result, sort_keys=True, indent=2)+'\n')
    print(result['date'], len(result['rates']), 'currencies')
