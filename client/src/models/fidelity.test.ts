// The forged models are DFO's, whole, so this layer must build DFO's shapes to the bit, and only bytes show that.
// Each hash is what DFO's own Building Forge, Prop Forge or Room Kit builds from the same table: a building from
// every stretch of the table and every kind of wing, a prop of every family, and pieces of the kit with doors,
// slopes and the big rooms; but not a building's windows, which are the game's own, 2 m wide and their frame alone,
// and left out where a lower wing's gable stands in the wall as where a door does. It covers the positions, normals,
// UVs and indices as bytes, then the parts. A deliberate change to a shape re-pins its hash.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import type { ForgedModel } from './model.ts';
import { buildingModel, withoutDoors } from './buildings.ts';
import { propModel } from './props.ts';
import { kitModel } from './roomKit.ts';
import { buildingTable, kitTable, propTable } from './fixtures.test.ts';

function modelHash(model: ForgedModel): string {
  const hash = createHash('sha256');
  for (const array of [model.positions, model.normals, model.uvs, model.indices])
    hash.update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  hash.update(JSON.stringify(model.parts.map((part) => [part.archive, part.record, part.start, part.count])));
  return hash.digest('hex');
}

const PINNED: Record<'buildings' | 'buildingsWithoutDoors' | 'props' | 'kit', Record<number, string>> = {
  buildings: {
    107: '5e8f04b1b209b71db6e8f957ee27ca4aba04777f47416a8cca1296761ce94bca',
    109: 'b6e9c25b3e3e571ceb1c50c722e57cabe5cc2cdde8bb682869b99e7ac0073949',
    110: '5d1271f7fbabe1cfd4b08aa6fb8516cc77891e439010d73bfbc68f2ad4b7a050',
    120: 'c0e1ffc717881152abf1aa4353e783a76914cfff639e9d2064a1546c85387003',
    125: '6b753231e3cf00947e5ae35d26b0fc29392e0439d337a98469b24371de33767e',
    133: 'f9284e29712eff2ce3723f7a01b48c302d52c260fa9f72625c87daaadd6a73a6',
    146: '92cfa32ac10b2388ffeccf85a2fd16310a709920a017286709e2e0cba1f0afeb',
    159: '01a283bb46a5ca818b907cd398bce467cf787a0e87aa61a248b9e5664b5cfc6a',
    208: '3450202ac177cc062db89f5cec642d1922ce6fa55382c1f927543cfbd717b208',
    224: '0c26b6e3a6a3519d545c3c5d90bad8827049634c8de25df94ea9a4ba9373c06e',
    240: 'a6f7b12ba2b417e4640cac1c14476647f828f427ee769bb5ba36b679a9b278d3',
    253: '10d45cf3a7b9a678aa0b0289953b899751ab14f870cc0a91f96c4304097f935f',
    314: 'cb0e350ac5e2abb43979338a4adef097ddb472bc8e3a83135eb7637ffee46961',
    317: 'fa6b2e5f4bb2cde34ef7706147ba933a6077ff83669f765a438eddf75c69c7c0',
    330: 'f07cea4416e982d2d0ba5bb1831a0e8485d7ff2cffb829e2895cb7c4ddef99ae',
    345: '846698870ae5d16f2d5bcc9e434ff5b080ea7e5c4513564986ec5139dad807fa',
    402: '2b778be72118dc7ae6f164fa7280d15b477534bc91302891b4ada9810c365861',
    417: 'aa2d087e894f99709354ff040d4ae0d4d84294b15db88ae943a932341c38076b',
    439: '05f61560426c1ceb7b31d64317b13b48b5b35510ea506fddb3c591d39b1df8a0',
    444: 'bbbe59818239b3682c87dcc502bc268beeb67f1ff43c6757249c0e6699977092',
    445: 'd1088a4ecb4b7048c04d61cc77b72189ab4f9e8ac4dceb34c50e712488df6ccc',
    446: 'f729de56579775e815ecab74c9c636f7cb2a0622cf21f72158c15c51dfa6936a',
    448: '2cdd6f114b860621e056ce2ff8f9453804f5f4dbf13b35efba3cb47daf80941a',
    451: '3592bf8c826ee1133910f48dffd11dd1ef9995d282494503c990e55b1ba80fa0',
    458: '3e22a332cadb39064da87c2004af5dbbf49c9c9a0e68ac7cd3d2dec9258c40c6',
    520: '3ed629f36d7d39f56a2aba8f77b2d2cf3ca34e8f19f1a65178880968ea91f819',
    521: '47716ba40f8b1bd4e671e8f45390047ce8696ee9e17419a8ac0b019606d1e9cc',
    522: 'f645bfb2971722fa5b440691fa655eb4ef3ce2d9a7b22b13fc4f913636aa6e78',
    533: 'd708eabf45fa965053edde8ffb8d6c7afb8bb85ffc7f7318b92ba7fa74d8c7ba',
    546: 'a14df6ef733ee59f022d8a1020cc83260016793184651572a61c7ded5602e1e1',
    561: '6c9d9dec5aa426c3bf0316074998061b700d4f935decc657bf9ee10994cf94c5',
    610: 'c5b13aa7324b34754e4071fd8552be0e5adfbebba3d0bb56103ca3a0d5f9f1d2',
    626: '1822917e9f2d92077f02066df78176e18ea82ecb53404b6f52621b31c3937599',
    645: '28753cbc2d0f1f400e6bb3b9952e12f8e80dbd4bcc0d9b0d4c46fb63060529c2',
    658: 'db1dc9e33654bcbc66b4d8b42670492c2133fb0f9f0c34602caed2eececa91ef',
    708: '6bf61a31927ed58a68868722e534b689e5373873a31cc3575c39ff92b82f8ab1',
    721: 'd74fe1b883343fb13ee500ee1ece2c42b7e068207d65a01aec031f5bce7626c1',
    744: '0375d3adddec5f03f09d0c0838300c3ee8771762eb42ac15f8923a23ec344291',
    758: '73b7f108b5386cff71d752dec3d9a944f32cd215211b4ecc14296d01ee0077c9',
    847: 'd2cf3a31b799ed9b319ee427194c83b45be87b734bdf37ed3d4267cc7ff5a64b',
    862: '0718cb5faaf4130019d38dfb48a461e1dfe3b8dd9466a193412d1705d980f89d',
    909: '05332dd6de0f47ef943a673d88c3cd00dbc53046d19f6c51fa5b11b28db61d0a',
  },
  buildingsWithoutDoors: {
    444: 'c61987861fcbc22ff886c71f169b0901e15d135e5a47c315ce997465185cb65c',
    445: '12391ad8b2ced472c93f5255cc1ef4bfff85bef300cd805afd5b82784908f962',
    446: '9ae5f4ec00f4cb33ae3211c23699e5f2b5756a2c5e0fed681a7e00dfdfac1bde',
    107: 'a5b9d0d6e8bf9e613b300b801ea7cb1ad1d658b4cd314d33865ec277fbcfce16',
  },
  props: {
    5103: '865ed32312d8e52bdf412a2d6ad9038e4650ae37e731d63a27b0da90bc5ac982',
    6101: '3293055efd4dc3f8d196723660a982f530e62b7cbda3f0c8226b3dce4e0619b2',
    6308: '20c88f9c36c2aa873581075f6ae5f4fd9eef6b8e9e11fa85b4ef526c197dfff6',
    40012: '7f8066e4b6358219fc347c3ad24516b112ff5e8df985975d96b6520a1fe6ee5b',
    41000: 'aac931a77058a3174658b04a67675e44e06a2087d08e2b5be913427bbe81bf6a',
    41002: 'e061bd0511f2e5ccee8ae7e461cc681c34f52e13c0a5756c1a0b321657f89e99',
    41003: 'dfd18b7a4840868b759f445409952e56c281ae3a6f0bee4b64fa9a6690a0071e',
    41005: '3f347ccb06be3cd30ccbd0e3c616a8e9b12b05a2ac4ebb7733fd0a4580326e03',
    41007: 'b7d7b280db29778785d292e396f07022ba581e6eea9199f798ffbdb3d2a96367',
    41009: '455410e64d95999903e7ff4b7211b06c4e2d38b6d74e790e2a3bbf3c48129e6d',
    41020: '241a3cf83152d821f27aa7ac5c4c867f2adfdb173d03e6f6a8b1597b79c38718',
    41021: '5bc54fa49a37587b0fe1b4c755806cf1c16bd0c8d3bd53ed55dfceb0ebbd38fc',
    41032: '0eb37e681cbefbc8a9f0ebce75452f75161a9ce02396abe0ec91803f3722875c',
    41033: '3a8ce8b21d5619877847fae3093c01b9186ab233e11d7e9908a66553fb8473d7',
    41035: 'ea1d903b2b89b020e0ed1fc3a471dd42654ac31def75af481e6ee0a0d651adde',
    41100: '0b5bcdad19a0659ccfb59fe317161e597665de3035bfa93616a3246e3220103c',
    41105: 'b9431d76155820b7b6ef5fe7961d7226bf4006981edc94a700d607cdbf019c5e',
    41108: 'c3808d44c62b8e6eef2ee972a9a6ae97cde34ebe82d3c741c4bdeb46d046e6e8',
    41115: '99abadd16ba4ef7e4470b37f432f1f11959f0e249fdc11bc9accea389a65d746',
    41116: '1351ab97c778f7d54ccc2c0f7ca958ce190dd53caadd2e208e89a0aa162821d9',
    41120: 'a66ed106186ad9ca3d7d18d6e5f4617ccc3e8241a5152b75e82f3496d055a892',
    41126: 'dac90f7be0d2604ada23a73b11d7d22e144cfece562a83d915a11c0710c73078',
    41127: 'fe45edc47da35d19e4f1a647930eb86568beb1a066a5181305ee27d10995af98',
    41200: 'a6b5efe27fe47d6df0ee83a0cf10417095df9b76c0e00e9a44d27ad9811ec191',
    41206: '69e2c358e912cad5a5e8e22448582633557379373c621e096ec060fcaa2da5a6',
    41209: 'e7e36fc22320ab23cea5c0eef0fe781c213a2e391f7d16539343ed02b246cf2a',
    41214: 'a5f572b99a6559036aff777518f7bbf10de30eaa08455f8c9ca03c84e339793e',
    41216: '0fac5271a25fe6c25142ac2d80f9695d2985970e35e0002836ed477bb344292e',
    41220: 'f5cfa7a078e1b4250861488ce58c9640561b70d988e709ec36a5a66fef8a9663',
    41402: 'b9598e5a8cceebbd6cce93cdbe163739f5fab0ee1d486a9ebdcdb2cbf0556c18',
    41409: '207a492b8eecf0706b52e293d6d0462c0c0b39ac5b5702588b4525fc70c16b44',
    41508: '42b9088b6edeb83c9823b03fc71892b0deaeadb0ea75b957dc1bd05600bf6e9d',
    41700: '48083075a9a6c5f8c879949b03f961c8dfeec094e7e732e47fd46709f295532f',
    41702: '817ca4b9baf63d4b928ad6f23c81bfd3404e0ac5405e83f30595c51b23310767',
    41704: '606dc82533a95a0af87f37824c81996049f4cc922da33c2865b779ddf673c65c',
    41720: '9048c047773da86833df9f54620bb8dd2d76af2038cc8adf5f9f2615be398f1c',
    41722: '290e49f5be0c6339fcc8129b3cf2f736263f7b5c1c0f21df0e6619aec9509224',
    41723: 'af3e6923285d25b837e892ea058420de4ddd1673521193753d8c3bf7b38fb4f8',
    41726: '3186935ab6f18679f2667c68ac6cb76dd20c87b4a11647e7dbfc65cafd943860',
    41739: 'eb5af1bf266691fe209fe3c98d179ae6a0752d61d3870e8853fc0c8ab0fcc91f',
    41816: '8736ccb6240634a9e6b9a928809131ec7009bd558128474a694a3255b4f87fb0',
    41901: '44f7ebc13b3e72fa3b08e4a099bd906b8ed8f2db01e3367a0a8de9fcba0bd66c',
    42000: 'efbf38a3a0b7a59a38690945b678327fd2bff53410279349c00c47c7b304f863',
    42001: 'e0d835c921abd09d39f05005c22a9b4d6e194b6fc2068eaac74d201b66d83c6e',
    43003: '2a1484daa62a916b75e761d2fefac762a08cfc575d4dd3b1cece5b97117a978e',
    43007: 'ef571c57bc30f94c77db5dde220555d94e282ac241290acb7b28e9b3eaf58ae9',
    43011: '52d797df92e312674a3fa6095b02752ab8ae403a032c9dd9a0f03407d86fe663',
    43027: '6a6a5a2edc58beb4f21ddde8b365283eb2e1952dd76d21f85763d9f411d2cd96',
    43055: 'ed79bf55ec5bb832f10ddd83bac1e9c6ca79861b073b1c43371df4b3cc64f149',
    43071: '9c96167475798cbf84c5d4a828d77046d10925919a40bf103b2faf10088441f1',
    43075: '68af3b460b996360d3142896713c092bbd1f021cf4d9cd0e8bd78530fefbb1cc',
    43079: '4d864245c874b40cc627d930228572a6a1e9ece14a845d33fa4e5af0bdcfe087',
    43083: '124b8158158154f881047c9f2cc57f0e1dfaa0870d5ab533b45bd073922071e4',
    43109: '3b0d226a30b5534e74f323ca01a0bc2b75c75b7de893760c0fe97681a0982f0e',
    43113: '130babb493b3b668b27e7fa94815192bcb545dc98eb0283612f52549d7e04fb9',
    43137: '0333a2bb03b24221f2316d76a60cec8bc3316e01bd2be85c157a16a49e2ecab4',
    43200: '2d874b26bff87467b60be193360a9927fc526d2464dc51171acb0179ea906b73',
    // Not DFO's: the well house's posts carry its ridge, where DFO's stop at the eaves.
    43202: '7ad797e79441c196fdc98a7452bd976aa370b5eb407a80d74944d85b23ecca9f',
    43307: '7226984d34b8ee0a2039ade4da8ea778a08a2cc72835c50fbaf0262d39f2cafe',
    43600: 'acf4cf6ae1646151ca1a6d80baa499b43e96f8343b47bf55aa97616cb006b2c2',
    43702: '55a641af1405c810012012e05baeebeeacb1bc8fca9661134688b010a591a839',
    43737: '6bccb18c467107415c3543fb28f1981377b76c5d1c968a501ff2e3fa405a13d7',
    51115: 'ed5474b16a4971a26dd5102d981d8b39870266af2ecb10ba0f80a52a1c18f697',
    62310: '20c547baf8c715d1ed1b84743048e6eea9302c90d9cb3a601006b6351347798d',
    62324: 'd02d9fd7eb3e67bc9f6a9a426f6c22b0c05711ba924b18725a932c97389f23fb',
  },
  kit: {
    1000: '131a65b025d6357a028cf3ea3169a400d84dddd84dad395fbe31092450d429e3',
    2007: 'a03f90f122576c253be0d5179b41399e2d7bf93a9fd1b8a8532e20ab19c5c4d8',
    3002: 'c51b43960948f91b1ce368589a44f4f16a7cd21b41e5fcb4a8f8f10d8ff66089',
    3030: '852cdf8eaebab3a1f165908ee0f7acae2543557287602b027db0bd5709058689',
    3430: 'e06ee2224ae052c3a7ea9509007ffaf1b55cc08af80ca475b44d28397d5d19b8',
    4702: 'feb824b9afdf530fc0155f60ac4051d00cb053351bf6869f521ddb73ff5574ff',
    8513: '2dd70cb4613ba9da7a0e4f4c09aa04dcb7558205bd315b51977c03c06272b68b',
    11000: 'b6aab3117d89b67843dfdaa1084a2b0bf964fa1725f65f6ec1aa2ccbc635da62',
    11405: 'a65a8179dd6f3cdd6d10e25b0c864cc631cb553951c5812ea31745c83a0dd624',
    14808: 'a91a9a25f76d174256fab41da3928cf5f5ef46d402e86e94a60eb11db6648721',
    15713: 'a1e7856272715481ab2c3b916453ce98efea9ae41a0a5f9d66846574b16fa153',
    20020: '4ea06f0826b848c740d80aa892cfdbb4b8f6f68f2e409245594f0319b29ef1f8',
    28308: '0274746abee89186d46d5b039125c5694910e889392428eafb9e2bd6980624cb',
    31006: '3f65795a6474b958de3cf5edc2b7e7c81986cf86c4c9f9035c8a7a2ef778a9a5',
    31031: '6e399142fe2c437b0da9e8afb071c75e8c7d184cb1af77e0b9e2e1f6dd4d7b32',
    31300: 'a0796f2a792f96cb1970a27c47ea52d266b1f45bd884e1b0bf87e02dd12afd73',
    31429: 'aad0a45192ad38dcfd6df1858134062e7907a69f3965b34096faf78ebae98546',
    31720: '639e4b64be28ecc7799eb93bb246946292c04826f001e73ebfd2ff5db39fa1bd',
    34500: '0521979893bcbc4437a634b1a4f9c9cc2a222f34a40f8fb56575eb03adcf4ccf',
    44016: 'bb03344e5c28989d771d88dadeb747554a73b812ba8067d916539878c42abcce',
  },
};

const hashesOf = (pinned: Record<number, string>, build: (id: number) => ForgedModel | null): Record<number, string> =>
  Object.fromEntries(
    Object.keys(pinned).map((id) => {
      const model = build(Number(id));
      return [id, model ? modelHash(model) : 'no model'];
    }),
  );

test("a building is DFO's to the bit, with its doors and without", () => {
  assert.deepEqual(
    hashesOf(PINNED.buildings, (id) => buildingModel(buildingTable, id)),
    PINNED.buildings,
  );
  assert.deepEqual(
    hashesOf(PINNED.buildingsWithoutDoors, (id) => {
      const model = buildingModel(buildingTable, id);
      return model && withoutDoors(model);
    }),
    PINNED.buildingsWithoutDoors,
  );
});

test("a prop of every family is DFO's to the bit", () => {
  assert.deepEqual(
    hashesOf(PINNED.props, (id) => propModel(propTable, id, { closed: false })),
    PINNED.props,
  );
});

test("a piece of the rooms' kit is DFO's to the bit", () => {
  assert.deepEqual(
    hashesOf(PINNED.kit, (id) => kitModel(kitTable, id)),
    PINNED.kit,
  );
});
