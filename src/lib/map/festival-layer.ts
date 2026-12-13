import { getFestivalMapPoint, type Festival } from '$lib/domain/festival';

/** 축제 위치는 진입 핀으로 표시한다. */
export function createFestivalLayer(maps: any, map: any, festival: Festival, selected: boolean, onSelect: () => void) {
	const area = festival.area;
	const point = getFestivalMapPoint(area);
	if (!point) return { dispose() {} };
	const element = document.createElement('button');
	element.type = 'button';
	element.style.cssText = 'position:relative;display:flex;align-items:center;justify-content:center;width:46px;height:46px;background:transparent;border:0;cursor:pointer;';
	const pin = document.createElement('img'); pin.src = '/images/map/event-pin.svg'; pin.alt = ''; pin.width = 46; pin.height = 46;
	const title = document.createElement('span'); title.textContent = festival.mapLabel || festival.name;
	title.style.cssText = 'position:absolute;bottom:50px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#fff;border:1px solid #e7e1e3;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:700;color:#a61942;';
	element.setAttribute('aria-label',`${festival.name} · 부스와 공연 보기`); element.append(pin);
	if (!selected) element.append(title);
	element.addEventListener('click',(event)=>{event.stopPropagation();onSelect();});
	const marker = new maps.Marker({map,position:new maps.LatLng(point.latitude,point.longitude),zIndex:150,icon:{content:element,size:new maps.Size(46,46),anchor:new maps.Point(23,43)}});
	return { dispose() { maps.Event.clearInstanceListeners(marker); marker.setMap(null); } };
}
