import { Store, Employee, Vendor, ERPConfigSettings, TargetAOP } from '../types/erp';
import { saveStore, saveEmployee, saveVendor, saveTargetAOP, saveERPConfig, logAuditEvent } from './erpDataService';

export const INITIAL_STORES: Store[] = [
  {
    id: 'store_indiranagar',
    name: 'Indiranagar Flagship Experience Centre',
    code: 'EL-BLR-01',
    city: 'Bengaluru',
    address: '840, 100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
    phone: '+91 80 4120 4400',
    email: 'indiranagar@elaraliving.in',
    managerName: 'Arjun Nambiar',
    active: true,
    monthlyTargetPaise: 150000000, // ₹1.5 Crore in paise
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'store_whitefield',
    name: 'Whitefield Design Studio',
    code: 'EL-BLR-02',
    city: 'Bengaluru',
    address: 'Nexus Shantiniketan, Whitefield Main Road, Bengaluru 560066',
    phone: '+91 80 4155 8820',
    email: 'whitefield@elaraliving.in',
    managerName: 'Pooja Kashyap',
    active: true,
    monthlyTargetPaise: 120000000, // ₹1.2 Crore
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'store_jubilee_hills',
    name: 'Jubilee Hills Experience Centre',
    code: 'EL-HYD-01',
    city: 'Hyderabad',
    address: 'Road No. 36, Jubilee Hills, Hyderabad 500033',
    phone: '+91 40 6820 1100',
    email: 'jubileehills@elaraliving.in',
    managerName: 'Vikram Reddy',
    active: true,
    monthlyTargetPaise: 180000000, // ₹1.8 Crore
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'store_gurgaon',
    name: 'Gurgaon Galleria Studio',
    code: 'EL-NCR-01',
    city: 'Gurgaon',
    address: 'DLF Phase 4, Golf Course Road, Gurugram, Haryana 122002',
    phone: '+91 124 492 9000',
    email: 'gurgaon@elaraliving.in',
    managerName: 'Meera Chawla',
    active: true,
    monthlyTargetPaise: 200000000, // ₹2.0 Crore
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
];

export const INITIAL_VENDORS: Vendor[] = [
  {
    id: 'ven_hafele',
    companyName: 'Häfele India Pvt. Ltd.',
    category: 'hardware',
    contactPerson: 'Sandeep Malhotra',
    phone: '+91 98200 45671',
    email: 'orders.hafele@elaraliving.in',
    gstin: '27AAACH1234F1Z8',
    city: 'Mumbai / Bengaluru',
    paymentTerms: 'Net 30 Days',
    rating: 4.9,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'ven_blum',
    companyName: 'Blum India (Fittings & Motion)',
    category: 'hardware',
    contactPerson: 'Karan Shenoy',
    phone: '+91 98112 33490',
    email: 'blum.procure@elaraliving.in',
    gstin: '27AABCB9876K1Z2',
    city: 'Bengaluru',
    paymentTerms: 'Net 15 Days',
    rating: 5.0,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'ven_tesa',
    companyName: 'Action TESA (HDHMR & Particle Boards)',
    category: 'plywood_boards',
    contactPerson: 'Ramesh Aggarwal',
    phone: '+91 98101 22849',
    email: 'tesa.direct@actiontesa.com',
    gstin: '07AAACA4455H1Z3',
    city: 'New Delhi / Bengaluru Depot',
    paymentTerms: 'Advance / 100% on Dispatch',
    rating: 4.8,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'ven_merino',
    companyName: 'Merino Laminates & Special Finishes',
    category: 'laminates',
    contactPerson: 'Sunil Verma',
    phone: '+91 97410 88722',
    email: 'southsales@merinoindia.com',
    gstin: '06AAACM3312B1Z9',
    city: 'Bengaluru Hub',
    paymentTerms: 'Net 21 Days',
    rating: 4.7,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'ven_bosch',
    companyName: 'BSH Home Appliances (Bosch & Siemens)',
    category: 'appliances',
    contactPerson: 'Preeti Deshmukh',
    phone: '+91 98205 77123',
    email: 'built-in.appliances@bshg.com',
    gstin: '27AAACB5521L1Z4',
    city: 'Mumbai',
    paymentTerms: 'Net 30 Days',
    rating: 4.8,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
];

export const INITIAL_EMPLOYEES: Employee[] = [
  {
    id: 'emp_admin',
    employeeId: 'EMP-EL-001',
    fullName: 'Furniture Lanes India (Director)',
    email: 'furniturelanesindia@gmail.com',
    phone: '+91 98860 12345',
    designation: 'Managing Director & Principal Architect',
    reportingManager: 'Board of Directors',
    role: 'super_admin',
    storeId: 'store_indiranagar',
    storeName: 'Indiranagar Flagship Experience Centre',
    joiningDate: '2023-01-15',
    department: 'Management',
    commissionPct: 0,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'emp_arjun',
    employeeId: 'EMP-EL-101',
    fullName: 'Arjun Nambiar',
    email: 'arjun.n@elaraliving.in',
    phone: '+91 98450 11223',
    designation: 'Experience Centre Manager',
    reportingManager: 'Furniture Lanes India (Director)',
    role: 'store_manager',
    storeId: 'store_indiranagar',
    storeName: 'Indiranagar Flagship Experience Centre',
    joiningDate: '2023-04-01',
    department: 'Sales',
    commissionPct: 2.0,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'emp_tanvi',
    employeeId: 'EMP-EL-102',
    fullName: 'Tanvi Saxena',
    email: 'tanvi.s@elaraliving.in',
    phone: '+91 99160 33445',
    designation: 'Principal Architect & Senior Designer',
    reportingManager: 'Arjun Nambiar',
    role: 'interior_designer',
    storeId: 'store_indiranagar',
    storeName: 'Indiranagar Flagship Experience Centre',
    joiningDate: '2023-06-15',
    department: 'Design',
    commissionPct: 3.5,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
  {
    id: 'emp_rohit',
    employeeId: 'EMP-EL-103',
    fullName: 'Rohit Kulkarni',
    email: 'rohit.k@elaraliving.in',
    phone: '+91 98800 66778',
    designation: 'Execution Project Manager',
    reportingManager: 'Arjun Nambiar',
    role: 'project_manager',
    storeId: 'store_indiranagar',
    storeName: 'Indiranagar Flagship Experience Centre',
    joiningDate: '2023-08-01',
    department: 'Projects & Execution',
    commissionPct: 1.5,
    active: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system_bootstrap',
  },
];

export async function bootstrapSystemDefaults(userEmail: string): Promise<boolean> {
  try {
    for (const store of INITIAL_STORES) {
      await saveStore(store, true);
    }
    for (const vendor of INITIAL_VENDORS) {
      await saveVendor(vendor, true);
    }
    for (const emp of INITIAL_EMPLOYEES) {
      await saveEmployee(emp, true);
    }

    const currentYear = 'FY 2026-27';
    const month = 'November';

    // 1. Company Level Target
    const companyTarget: TargetAOP = {
      id: `aop_company_${month}_${currentYear.replace(/\s+/g, '_')}`,
      targetType: 'company',
      financialYear: currentYear,
      month,
      targetSalesPaise: 650000000, // ₹6.5 Crore
      achievedSalesPaise: 0,
      targetCollectionPaise: 550000000, // ₹5.5 Crore
      achievedCollectionPaise: 0,
      leadsTarget: 200,
      leadsAchieved: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: userEmail,
    };
    await saveTargetAOP(companyTarget, true);

    // 2. Store Level Targets
    for (const store of INITIAL_STORES) {
      const aop: TargetAOP = {
        id: `aop_store_${store.id}_${month}`,
        targetType: 'store',
        storeId: store.id,
        storeName: store.name,
        financialYear: currentYear,
        month,
        targetSalesPaise: store.monthlyTargetPaise,
        achievedSalesPaise: 0,
        targetCollectionPaise: Math.round(store.monthlyTargetPaise * 0.85),
        achievedCollectionPaise: 0,
        leadsTarget: 45,
        leadsAchieved: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: userEmail,
      };
      await saveTargetAOP(aop, true);
    }

    // 3. Employee Level Targets
    const employeeTargets: TargetAOP[] = [
      {
        id: `aop_emp_tanvi_${month}`,
        targetType: 'employee',
        storeId: 'store_indiranagar',
        storeName: 'Indiranagar Flagship Experience Centre',
        employeeId: 'emp_tanvi',
        employeeName: 'Tanvi Saxena',
        financialYear: currentYear,
        month,
        targetSalesPaise: 40000000, // ₹40 Lakh
        achievedSalesPaise: 0,
        targetCollectionPaise: 35000000,
        achievedCollectionPaise: 0,
        leadsTarget: 15,
        leadsAchieved: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: userEmail,
      },
      {
        id: `aop_emp_arjun_${month}`,
        targetType: 'employee',
        storeId: 'store_indiranagar',
        storeName: 'Indiranagar Flagship Experience Centre',
        employeeId: 'emp_arjun',
        employeeName: 'Arjun Nambiar',
        financialYear: currentYear,
        month,
        targetSalesPaise: 80000000, // ₹80 Lakh
        achievedSalesPaise: 0,
        targetCollectionPaise: 70000000,
        achievedCollectionPaise: 0,
        leadsTarget: 25,
        leadsAchieved: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: userEmail,
      },
    ];
    for (const empTarget of employeeTargets) {
      await saveTargetAOP(empTarget, true);
    }

    const config: ERPConfigSettings = {
      defaultGstRate: 18,
      standardDiscountLimitPct: 8,
      storeManagerDiscountLimitPct: 15,
      currencySymbol: '₹',
      defaultTimezone: 'Asia/Kolkata',
      companyName: 'Elara Living',
      companyGstin: '29AABCE1234F1Z5',
      companyAddress: '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
      companyPhone: '+91 80 4920 1800',
      companyEmail: 'contact@elaraliving.in',
    };
    await saveERPConfig(config);

    await logAuditEvent('BOOTSTRAP_INITIAL_DATA', 'System', 'all', `Bootstrapped live experience centres, team roster and vendors`, 'store_indiranagar');
    return true;
  } catch (err) {
    console.error('Bootstrap error:', err);
    return false;
  }
}
