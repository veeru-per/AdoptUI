/* =============================================
   DATA DEFINITIONS
   ============================================= */

// Current logged-in user — used to namespace grid configurations
const CURRENT_USER_ID = 'user_v';

const ALL_FIELDS = [
  { id:'soNumber',    label:'Sales Order #',        type:'text',     value:'SO-2024-00847',   ro:true },
  { id:'customer',    label:'Customer',              type:'text',     value:'Acme Corporation' },
  { id:'custPO',      label:'Customer PO #',         type:'text',     value:'PO-AC-2024-5521' },
  { id:'orderDate',   label:'Order Date',             type:'date',     value:'2024-05-15' },
  { id:'reqDel',      label:'Requested Delivery',    type:'date',     value:'2024-06-10' },
  { id:'confDel',     label:'Confirmed Delivery',    type:'date',     value:'2024-06-12' },
  { id:'status',      label:'Status',                type:'select',   value:'Open',            opts:['Open','In Progress','Completed','Cancelled'] },
  { id:'salesOrg',    label:'Sales Org.',             type:'text',     value:'SO-US-01' },
  { id:'salesGrp',    label:'Sales Group',            type:'text',     value:'SG-WEST' },
  { id:'payTerms',    label:'Payment Terms',          type:'select',   value:'Net 30',          opts:['Net 15','Net 30','Net 60','2/10 Net 30'] },
  { id:'shipMethod',  label:'Shipping Method',        type:'select',   value:'FedEx Ground',    opts:['FedEx Ground','FedEx Express','UPS Standard','DHL Express'] },
  { id:'incoterms',   label:'Incoterms',              type:'select',   value:'DDP',             opts:['DDP','DAP','FOB','CIF','EXW'] },
  { id:'currency',    label:'Currency',               type:'select',   value:'USD',             opts:['USD','EUR','GBP','JPY'] },
  { id:'totalVal',    label:'Total Net Value',        type:'text',     value:'$248,750.00',     ro:true },
  { id:'priority',    label:'Priority',               type:'select',   value:'High',            opts:['Low','Medium','High','Critical'] },
  { id:'division',    label:'Division',               type:'text',     value:'Industrial' },
  { id:'distChannel', label:'Distribution Channel',  type:'text',     value:'Direct' },
  { id:'profitCtr',   label:'Profit Center',          type:'text',     value:'PC-MFG-01' },
  { id:'taxClass',    label:'Tax Class',              type:'select',   value:'Standard',        opts:['Standard','Exempt','Reduced'] },
  { id:'notes',       label:'Notes',                  type:'textarea', value:'Expedite delivery for critical items.' },
];

const ALL_COLS = [
  { id:'lineNo',    label:'Line #',        type:'number',   width:70,  align:'center' },
  { id:'material',  label:'Material #',    type:'text',     width:130 },
  { id:'desc',      label:'Description',   type:'text',     width:220 },
  { id:'qty',       label:'Qty',           type:'number',   width:75,  align:'right' },
  { id:'uom',       label:'UoM',           type:'text',     width:65,  align:'center' },
  { id:'unitPrice', label:'Unit Price',    type:'currency', width:110, align:'right' },
  { id:'discount',  label:'Disc %',        type:'number',   width:75,  align:'right' },
  { id:'netAmt',    label:'Net Amount',    type:'currency', width:120, align:'right' },
  { id:'delDate',   label:'Delivery Date', type:'date',     width:120 },
  { id:'plant',     label:'Plant',         type:'text',     width:85 },
  { id:'sloc',      label:'Storage Loc.',  type:'text',     width:100 },
  { id:'profitCtr', label:'Profit Center', type:'text',     width:115 },
  { id:'wbs',       label:'WBS Element',   type:'text',     width:120 },
  { id:'itemCat',   label:'Item Cat.',     type:'text',     width:90 },
  { id:'rejection', label:'Rejection',     type:'text',     width:105 },
];

const LINES = [
  { lineNo:10, material:'MAT-001234', desc:'Industrial Grade Pump Assembly',       qty:5,  uom:'EA',  unitPrice:'$12,500.00', discount:'5',  netAmt:'$59,375.00', delDate:'2024-06-12', plant:'PL01', sloc:'WH-A1', profitCtr:'PC-MFG',  wbs:'WBS-001', itemCat:'TAN', rejection:'' },
  { lineNo:20, material:'MAT-005678', desc:'Control Panel Unit 400V',               qty:2,  uom:'EA',  unitPrice:'$34,250.00', discount:'0',  netAmt:'$68,500.00', delDate:'2024-06-12', plant:'PL01', sloc:'WH-B2', profitCtr:'PC-ELEC', wbs:'WBS-001', itemCat:'TAN', rejection:'' },
  { lineNo:30, material:'SVC-00892',  desc:'Installation & Commissioning Service', qty:10, uom:'HR',  unitPrice:'$185.00',    discount:'0',  netAmt:'$1,850.00',  delDate:'2024-06-15', plant:'PL02', sloc:'',      profitCtr:'PC-SVC',  wbs:'WBS-002', itemCat:'TAX', rejection:'' },
  { lineNo:40, material:'MAT-009923', desc:'Spare Parts Kit – Annual Maintenance', qty:3,  uom:'KIT', unitPrice:'$2,175.00',  discount:'10', netAmt:'$5,872.50',  delDate:'2024-06-20', plant:'PL01', sloc:'WH-A3', profitCtr:'PC-MFG',  wbs:'WBS-003', itemCat:'TAN', rejection:'' },
  { lineNo:50, material:'MAT-012045', desc:'High Pressure Valve Set (10-pack)',     qty:12, uom:'SET', unitPrice:'$950.00',    discount:'8',  netAmt:'$10,488.00', delDate:'2024-06-10', plant:'PL03', sloc:'WH-C1', profitCtr:'PC-MFG',  wbs:'WBS-001', itemCat:'TAN', rejection:'' },
];

function createDefaultLayout() {
  return {
    name: 'Default Layout',
    rows: [
      {
        id: 'row_1',
        sections: [
          { id:'general',  title:'General Information', type:'form', visible:true, collapsed:false, flex:2,
            fields:['soNumber','customer','custPO','orderDate','reqDel','status','salesOrg','payTerms','currency','totalVal'] },
          { id:'shipping', title:'Shipping & Delivery',  type:'form', visible:true, collapsed:false, flex:1,
            fields:['shipMethod','incoterms','confDel','priority'] },
        ]
      },
      {
        id: 'row_2',
        sections: [
          { id:'lines', title:'Sales Order Lines', type:'grid', visible:true, collapsed:false, flex:1,
            columns:['lineNo','material','desc','qty','uom','unitPrice','discount','netAmt','delDate','plant'] },
        ]
      },
      {
        id: 'row_3',
        sections: [
          { id:'notesSec', title:'Notes & Remarks', type:'form', visible:true, collapsed:false, flex:1,
            fields:['notes'] },
          { id:'finSec', title:'Financial Summary', type:'form', visible:true, collapsed:false, flex:1,
            fields:['profitCtr','division','distChannel','taxClass'] },
        ]
      },
    ],
    colWidths: {},
  };
}
