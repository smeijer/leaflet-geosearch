import { http, HttpResponse } from 'msw';
import SearchControl from '../SearchControl';
import { EsriProvider } from '../providers/index';
import randomId from '../../test/randomId';
import candidates from '../providers/__tests__/esriCandidatesResponse.json';
import suggestions from '../providers/__tests__/esriSuggestResponse.json';

// Esri suggestions have no coordinates, the control looks the picked one up
// by its magicKey. These run the real provider against recorded answers.

function answerByOperation() {
  const operations = [];
  globalThis.server.use(
    http.get(
      'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/:operation',
      ({ params }) => {
        operations.push(params.operation);
        return HttpResponse.json(
          params.operation === 'suggest' ? suggestions : candidates,
        );
      },
    ),
  );
  return operations;
}

function setup(options = {}) {
  const div = document.createElement('div');
  div.id = randomId();
  document.body.appendChild(div);

  const map = new L.Map(div, { center: [0, 0], zoom: 2 });
  vi.spyOn(map, 'setView').mockReturnThis();
  const provider = new EsriProvider({ suggest: true });
  const control = new SearchControl({ provider, ...options }).addTo(map);
  const shown = [];
  map.on('geosearch/showlocation', (e) => shown.push(e));

  return { control, shown, input: control.searchElement.input };
}

const position = ({ x, y }) => [y, x];
const [first] = candidates.candidates;
const found = [first.location.y, first.location.x];

describe('Esri suggest with the control', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('enter on typed text looks the first suggestion up', async () => {
    const operations = answerByOperation();
    const { control, shown } = setup();

    await control.onSubmit({ query: 'Madurod' });

    expect(operations).toEqual(['suggest', 'findAddressCandidates']);
    expect(shown).toHaveLength(1);
    expect(position(shown[0].location)).toEqual(found);
    expect(control.markers.getLayers()).toHaveLength(1);
  });

  test('a clicked suggestion is looked up by its magicKey', async () => {
    const operations = answerByOperation();
    const { control, shown, input } = setup();

    input.value = 'Madurod';
    input.dispatchEvent(new Event('input'));
    await vi.waitFor(() =>
      expect(control.resultList.container.children).toHaveLength(
        suggestions.suggestions.length,
      ),
    );

    control.resultList.container.children[0].click();
    await vi.waitFor(() => expect(shown).toHaveLength(1));

    expect(operations).toEqual(['suggest', 'findAddressCandidates']);
    expect(input.value).toEqual(suggestions.suggestions[0].text);
    expect(position(shown[0].location)).toEqual(found);
  });
});
